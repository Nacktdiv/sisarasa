<?php

declare(strict_types=1);

namespace App\Services;

use App\Jobs\EvaluateQualityClaimJob;
use App\Models\Merchant;
use App\Models\Order;
use App\Models\QualityClaim;
use App\Models\SurpriseBox;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Handles post-receipt verification, star ratings, local evidence storage, and Gemma Vision consistency audits.
 */
final class QualityClaimService
{
    private const VALID_CONDITIONS = ['spoiled', 'damaged', 'acceptable', 'unclear'];
    private const VALID_RECOMMENDATIONS = ['approve_refund', 'manual_review', 'reject'];
    private const VALID_CONSISTENCY = ['sesuai_klaim', 'tidak_sesuai_klaim', 'perlu_tinjauan'];

    public function __construct(
        private readonly GemmaVisionClient $vision,
    ) {}

    public function submitClaim(
        User $buyer,
        Order $order,
        UploadedFile $photo,
        ?float $latitude = null,
        ?float $longitude = null,
        ?string $notes = null,
        int $rating = 5,
        bool $refundRequested = false,
    ): QualityClaim {
        $storedPath = $photo->store('claims', 'public');
        if ($storedPath === false) {
            throw new \RuntimeException('Gagal menyimpan foto bukti penerimaan pesanan.');
        }

        $trimmedNotes = $notes !== null && trim($notes) !== '' ? trim($notes) : null;
        $normalizedRating = max(1, min(5, $rating));

        try {
            $claim = DB::transaction(function () use (
                $buyer,
                $order,
                $storedPath,
                $latitude,
                $longitude,
                $trimmedNotes,
                $normalizedRating,
                $refundRequested,
            ): QualityClaim {
                $lockedOrder = Order::query()
                    ->with('surpriseBox')
                    ->lockForUpdate()
                    ->findOrFail($order->id);

                if ((int) $lockedOrder->user_id !== (int) $buyer->id) {
                    throw ValidationException::withMessages([
                        'order_id' => ['Anda tidak memiliki akses ke pesanan ini.'],
                    ]);
                }

                if ($lockedOrder->lifecycleStatus() !== 'diterima') {
                    throw ValidationException::withMessages([
                        'order_status' => ['Penilaian dan verifikasi hanya dapat dilakukan setelah pesanan diterima.'],
                    ]);
                }

                if ($lockedOrder->qualityClaim()->exists()) {
                    throw ValidationException::withMessages([
                        'order_id' => ['Penilaian dan verifikasi untuk pesanan ini sudah pernah dikirim.'],
                    ]);
                }

                $createdClaim = QualityClaim::create([
                    'order_id' => $lockedOrder->id,
                    'rating' => $normalizedRating,
                    'buyer_notes' => $trimmedNotes,
                    'refund_requested' => $refundRequested,
                    'photo_url' => '/storage/'.$storedPath,
                    'latitude' => $latitude,
                    'longitude' => $longitude,
                    'claim_status' => $refundRequested ? 'pending' : 'none',
                ]);

                $this->recalculateRatings($lockedOrder);

                return $createdClaim;
            });
        } catch (\Throwable $e) {
            Storage::disk('public')->delete($storedPath);
            throw $e;
        }

        EvaluateQualityClaimJob::dispatch($claim->id, $trimmedNotes);

        return $claim->fresh();
    }

    private function recalculateRatings(Order $order): void
    {
        $boxStats = QualityClaim::query()
            ->join('orders', 'quality_claims.order_id', '=', 'orders.id')
            ->where('orders.box_id', $order->box_id)
            ->whereNotNull('quality_claims.rating')
            ->selectRaw('COUNT(*) as rating_count, AVG(quality_claims.rating) as rating_avg')
            ->first();

        $boxCount = (int) ($boxStats?->rating_count ?? 0);
        SurpriseBox::query()
            ->whereKey($order->box_id)
            ->update([
                'rating_count' => $boxCount,
                'rating_avg' => $boxCount > 0 ? round((float) $boxStats->rating_avg, 2) : null,
            ]);

        $merchantId = $order->surpriseBox?->merchant_id;
        if ($merchantId === null) {
            return;
        }

        $merchantStats = QualityClaim::query()
            ->join('orders', 'quality_claims.order_id', '=', 'orders.id')
            ->join('surprise_boxes', 'orders.box_id', '=', 'surprise_boxes.id')
            ->where('surprise_boxes.merchant_id', $merchantId)
            ->whereNotNull('quality_claims.rating')
            ->selectRaw('COUNT(*) as rating_count, AVG(quality_claims.rating) as rating_avg')
            ->first();

        $merchantCount = (int) ($merchantStats?->rating_count ?? 0);
        if ($merchantCount > 0) {
            Merchant::query()
                ->whereKey($merchantId)
                ->update([
                    'rating_count' => $merchantCount,
                    'reputation_score' => round((float) $merchantStats->rating_avg, 2),
                ]);
        }
    }

    /**
     * Evaluates a post-receipt buyer photo using Gemma 4 26B Vision against the seller's box claim.
     *
     * @return array<string, mixed>
     */
    public function evaluateWithGemini(QualityClaim $claim, ?string $buyerNotes = null): array
    {
        $claim->loadMissing('order.surpriseBox.merchant');
        $resolvedNotes = $buyerNotes !== null && trim($buyerNotes) !== '' ? trim($buyerNotes) : $claim->buyer_notes;

        if (! $this->vision->isConfigured()) {
            $fallback = $this->fallbackVerdict(
                'skipped',
                'GEMINI_API_KEY belum dikonfigurasi; ulasan tersimpan dan keputusan refund ditangani oleh mitra.',
            );
            $claim->update(['ai_verdict_json' => $fallback]);

            return $fallback;
        }

        $image = $this->readClaimImage($claim->photo_url);
        if ($image === null) {
            Log::warning('Foto bukti penerimaan tidak ditemukan saat evaluasi Gemma Vision.', [
                'claim_id' => $claim->id,
                'photo_url' => $claim->photo_url,
            ]);

            $missing = $this->fallbackVerdict(
                'missing_photo',
                'File foto bukti tidak ditemukan di penyimpanan lokal; butuh tinjauan mitra.',
            );
            $claim->update(['ai_verdict_json' => $missing]);

            return $missing;
        }

        $result = $this->vision->analyzeImage(
            $image['bytes'],
            $image['mime_type'],
            $this->buildEvaluationPrompt($claim, $resolvedNotes),
            [
                'matches_seller_claim',
                'consistency_verdict',
                'condition',
                'recommendation',
                'confidence',
                'summary',
            ],
            55,
        );

        $parsed = $result['data'];
        $rawCondition = (string) ($parsed['condition'] ?? 'unclear');
        $rawRecommendation = (string) ($parsed['recommendation'] ?? 'manual_review');
        $rawConsistency = (string) ($parsed['consistency_verdict'] ?? 'perlu_tinjauan');

        $condition = in_array($rawCondition, self::VALID_CONDITIONS, true) ? $rawCondition : 'unclear';
        $recommendation = in_array($rawRecommendation, self::VALID_RECOMMENDATIONS, true)
            ? $rawRecommendation
            : 'manual_review';
        $consistencyVerdict = in_array($rawConsistency, self::VALID_CONSISTENCY, true)
            ? $rawConsistency
            : 'perlu_tinjauan';

        $matchesClaimRaw = $parsed['matches_seller_claim'] ?? null;
        if (is_bool($matchesClaimRaw)) {
            $matchesSellerClaim = $matchesClaimRaw;
        } elseif (is_string($matchesClaimRaw)) {
            $normalizedBool = strtolower(trim($matchesClaimRaw));
            $matchesSellerClaim = match ($normalizedBool) {
                'true', '1', 'ya', 'yes', 'sesuai' => true,
                'false', '0', 'tidak', 'no' => false,
                default => $consistencyVerdict === 'sesuai_klaim',
            };
        } else {
            $matchesSellerClaim = $consistencyVerdict === 'sesuai_klaim';
        }

        if ($consistencyVerdict === 'perlu_tinjauan' && is_bool($matchesClaimRaw)) {
            $consistencyVerdict = $matchesSellerClaim ? 'sesuai_klaim' : 'tidak_sesuai_klaim';
        }

        $confidence = isset($parsed['confidence']) ? max(0.0, min(1.0, (float) $parsed['confidence'])) : 0.0;
        $summary = trim((string) ($parsed['summary'] ?? ''));

        $verdict = [
            'status' => 'evaluated',
            'source' => 'gemma',
            'model' => $result['model'],
            'matches_seller_claim' => $matchesSellerClaim,
            'consistency_verdict' => $consistencyVerdict,
            'condition' => $condition,
            'recommendation' => $recommendation,
            'confidence' => round($confidence, 2),
            'summary' => $summary !== ''
                ? $summary
                : 'Hasil evaluasi AI tidak memberikan ringkasan; lanjutkan tinjauan manual.',
        ];

        $claim->update(['ai_verdict_json' => $verdict]);

        return $verdict;
    }

    private function buildEvaluationPrompt(QualityClaim $claim, ?string $buyerNotes): string
    {
        $box = $claim->order?->surpriseBox;
        $merchant = $box?->merchant;
        $boxTitle = $box?->title ?? 'Surprise Box';
        $storeName = $merchant?->store_name ?? 'Mitra SisaRasa';
        $sellerClaim = match ($box?->edibility_status ?? 'edible') {
            'animal_feed' => 'Pakan Ternak (tidak untuk manusia, namun wajar sebagai pakan hewan)',
            'compost_only' => 'Bahan Kompos (sisa organik untuk kompos, wajar bila layu/bukan pangan konsumsi)',
            default => 'Layak Makan Manusia (harus layak konsumsi, tidak berjamur/basi/rusak parah)',
        };
        $producedLine = $box?->produced_at?->toIso8601String() ?? 'tidak dicantumkan';
        $storageLine = $box?->storageConditionLabel() ?? 'tidak dicantumkan';
        $ratingLine = $claim->rating !== null ? "{$claim->rating}/5 bintang" : 'tidak dicantumkan';
        $refundLine = $claim->refund_requested ? 'Ya, pembeli mengajukan refund' : 'Tidak meminta refund (hanya ulasan)';
        $noteLine = $buyerNotes !== null ? "Catatan pembeli: {$buyerNotes}" : 'Catatan pembeli: tidak ada.';

        return <<<PROMPT
Anda adalah auditor kesesuaian produk dan keamanan pangan SisaRasa.
Bandingkan foto barang yang diterima pembeli dengan klaim penjual berikut:
- Nama Box: "{$boxTitle}" dari "{$storeName}"
- Klaim Penjual: {$sellerClaim}
- Waktu Pembuatan Dicatat Penjual: {$producedLine}
- Kondisi Penyimpanan Dicatat Penjual: {$storageLine}
- Penilaian Pembeli: {$ratingLine} ({$refundLine})
- {$noteLine}

ATURAN PENILAIAN KESESUAIAN:
1. Jika klaim penjual "Layak Makan Manusia", namun foto menunjukkan jamur, pembusukan, kemasan bocor parah, atau bukan makanan layak makan -> TIDAK sesuai klaim (matches_seller_claim = false, consistency_verdict = "tidak_sesuai_klaim", recommendation = "approve_refund").
2. Jika klaim penjual "Bahan Kompos" atau "Pakan Ternak", lalu foto memang menunjukkan sisa organik/pakan sesuai peruntukannya (bukan sampah plastik/kotak kosong/barang salah total) -> SESUAI klaim (matches_seller_claim = true, consistency_verdict = "sesuai_klaim", recommendation = "reject").
3. Jika foto buram/kurang jelas -> consistency_verdict = "perlu_tinjauan", recommendation = "manual_review".

Isi keenam field berikut persis:
- "matches_seller_claim": boolean JSON (true atau false).
- "consistency_verdict": pilih tepat satu dari "sesuai_klaim", "tidak_sesuai_klaim", atau "perlu_tinjauan".
- "condition": pilih tepat satu dari "spoiled", "damaged", "acceptable", atau "unclear".
- "recommendation": pilih tepat satu dari "approve_refund", "manual_review", atau "reject".
- "confidence": angka desimal 0.00 sampai 1.00.
- "summary": ringkasan bahasa Indonesia yang singkat dan objektif (maksimal 2 kalimat).
PROMPT;
    }

    /**
     * @return array{bytes: string, mime_type: string}|null
     */
    private function readClaimImage(string $photoUrl): ?array
    {
        if (! str_starts_with($photoUrl, '/storage/')) {
            return null;
        }

        $relativePath = Str::after($photoUrl, '/storage/');
        $disk = Storage::disk('public');

        if ($relativePath === '' || ! $disk->exists($relativePath)) {
            return null;
        }

        $bytes = $disk->get($relativePath);
        if (! is_string($bytes) || $bytes === '') {
            return null;
        }

        $mimeType = $disk->mimeType($relativePath);

        return [
            'bytes' => $bytes,
            'mime_type' => is_string($mimeType) && $mimeType !== '' ? $mimeType : 'image/jpeg',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function fallbackVerdict(string $status, string $summary): array
    {
        return [
            'status' => $status,
            'source' => 'fallback',
            'matches_seller_claim' => null,
            'consistency_verdict' => 'perlu_tinjauan',
            'condition' => 'unclear',
            'recommendation' => 'manual_review',
            'confidence' => 0.0,
            'summary' => $summary,
        ];
    }
}
