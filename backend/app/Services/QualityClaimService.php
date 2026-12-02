<?php

declare(strict_types=1);

namespace App\Services;

use App\Jobs\EvaluateQualityClaimJob;
use App\Models\Order;
use App\Models\QualityClaim;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Handles quality claim submission, local evidence storage, and Gemma Vision evaluation.
 */
final class QualityClaimService
{
    private const VALID_CONDITIONS = ['spoiled', 'damaged', 'acceptable', 'unclear'];
    private const VALID_RECOMMENDATIONS = ['approve_refund', 'manual_review', 'reject'];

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
    ): QualityClaim {
        $storedPath = $photo->store('claims', 'public');
        if ($storedPath === false) {
            throw new \RuntimeException('Gagal menyimpan foto bukti klaim kualitas.');
        }

        try {
            $claim = DB::transaction(function () use ($buyer, $order, $storedPath, $latitude, $longitude): QualityClaim {
                $lockedOrder = Order::query()->lockForUpdate()->findOrFail($order->id);

                if ((int) $lockedOrder->user_id !== (int) $buyer->id) {
                    throw ValidationException::withMessages([
                        'order_id' => ['Anda tidak memiliki akses ke pesanan ini.'],
                    ]);
                }

                if ($lockedOrder->order_status !== 'picked_up') {
                    throw ValidationException::withMessages([
                        'order_status' => ['Klaim kualitas hanya dapat diajukan setelah pesanan diambil.'],
                    ]);
                }

                if ($lockedOrder->qualityClaim()->exists()) {
                    throw ValidationException::withMessages([
                        'order_id' => ['Klaim kualitas untuk pesanan ini sudah pernah diajukan.'],
                    ]);
                }

                return QualityClaim::create([
                    'order_id' => $lockedOrder->id,
                    'photo_url' => '/storage/'.$storedPath,
                    'latitude' => $latitude,
                    'longitude' => $longitude,
                    'claim_status' => 'pending',
                ]);
            });
        } catch (\Throwable $e) {
            Storage::disk('public')->delete($storedPath);
            throw $e;
        }

        $trimmedNotes = $notes !== null && trim($notes) !== '' ? trim($notes) : null;
        EvaluateQualityClaimJob::dispatch($claim->id, $trimmedNotes);

        return $claim->fresh();
    }

    /**
     * Evaluates a claim photo using Gemma 4 26B Vision and saves a structured verdict to ai_verdict_json.
     *
     * @return array<string, mixed>
     */
    public function evaluateWithGemini(QualityClaim $claim, ?string $buyerNotes = null): array
    {
        if (! $this->vision->isConfigured()) {
            $fallback = $this->fallbackVerdict(
                'skipped',
                'GEMINI_API_KEY belum dikonfigurasi; klaim menunggu review manual admin.',
            );
            $claim->update(['ai_verdict_json' => $fallback]);

            return $fallback;
        }

        $image = $this->readClaimImage($claim->photo_url);
        if ($image === null) {
            Log::warning('Foto klaim tidak ditemukan saat evaluasi Gemma Vision.', [
                'claim_id' => $claim->id,
                'photo_url' => $claim->photo_url,
            ]);

            $missing = $this->fallbackVerdict(
                'missing_photo',
                'File foto klaim tidak ditemukan di penyimpanan lokal; butuh tinjauan manual.',
            );
            $claim->update(['ai_verdict_json' => $missing]);

            return $missing;
        }

        $result = $this->vision->analyzeImage(
            $image['bytes'],
            $image['mime_type'],
            $this->buildEvaluationPrompt($claim, $buyerNotes),
            ['condition', 'recommendation', 'confidence', 'summary'],
            55,
        );

        $parsed = $result['data'];
        $rawCondition = (string) ($parsed['condition'] ?? 'unclear');
        $rawRecommendation = (string) ($parsed['recommendation'] ?? 'manual_review');

        $condition = in_array($rawCondition, self::VALID_CONDITIONS, true) ? $rawCondition : 'unclear';
        $recommendation = in_array($rawRecommendation, self::VALID_RECOMMENDATIONS, true)
            ? $rawRecommendation
            : 'manual_review';

        $confidence = isset($parsed['confidence']) ? max(0.0, min(1.0, (float) $parsed['confidence'])) : 0.0;
        $summary = trim((string) ($parsed['summary'] ?? ''));

        $verdict = [
            'status' => 'evaluated',
            'source' => 'gemma',
            'model' => $result['model'],
            'condition' => $condition,
            'recommendation' => $recommendation,
            'confidence' => round($confidence, 2),
            'summary' => $summary !== ''
                ? $summary
                : 'Hasil evaluasi AI tidak memberikan ringkasan; lanjutkan review manual.',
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
        $noteLine = $buyerNotes !== null ? "Catatan pembeli: {$buyerNotes}" : 'Catatan pembeli: tidak ada.';

        return <<<PROMPT
Anda adalah auditor keamanan pangan SisaRasa. Evaluasi foto makanan dari Surprise Box "{$boxTitle}" milik "{$storeName}".
{$noteLine}

Periksa indikasi visual jamur, basi, perubahan warna ekstrem, kerusakan kemasan parah, atau ketidaksesuaian kondisi layak konsumsi.
Nilai empat field berikut:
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
            'condition' => 'unclear',
            'recommendation' => 'manual_review',
            'confidence' => 0.0,
            'summary' => $summary,
        ];
    }
}
