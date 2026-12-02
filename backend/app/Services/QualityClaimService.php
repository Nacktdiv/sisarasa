<?php

declare(strict_types=1);

namespace App\Services;

use App\Jobs\EvaluateQualityClaimJob;
use App\Models\Order;
use App\Models\QualityClaim;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Handles quality claim submission, local evidence storage, and Gemini Vision evaluation.
 */
final class QualityClaimService
{
    private const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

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
     * Evaluates a claim photo using Gemini Vision and saves a structured verdict to ai_verdict_json.
     *
     * @return array<string, mixed>
     */
    public function evaluateWithGemini(QualityClaim $claim, ?string $buyerNotes = null): array
    {
        $apiKey = trim((string) config('services.gemini.api_key', ''));
        if ($apiKey === '') {
            $fallback = $this->fallbackVerdict(
                'skipped',
                'GEMINI_API_KEY belum dikonfigurasi; klaim menunggu review manual admin.',
            );
            $claim->update(['ai_verdict_json' => $fallback]);

            return $fallback;
        }

        $image = $this->readClaimImage($claim->photo_url);
        if ($image === null) {
            Log::warning('Foto klaim tidak ditemukan saat evaluasi Gemini Vision.', [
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

        $model = trim((string) config('services.gemini.model', 'gemini-2.5-flash'));
        if ($model === '') {
            $model = 'gemini-2.5-flash';
        }

        $response = Http::withHeaders([
            'x-goog-api-key' => $apiKey,
        ])
            ->acceptJson()
            ->timeout(25)
            ->post(self::GEMINI_API_BASE."/{$model}:generateContent", [
                'contents' => [[
                    'parts' => [
                        ['text' => $this->buildEvaluationPrompt($claim, $buyerNotes)],
                        [
                            'inlineData' => [
                                'mimeType' => $image['mime_type'],
                                'data' => base64_encode($image['bytes']),
                            ],
                        ],
                    ],
                ]],
                'generationConfig' => [
                    'responseMimeType' => 'application/json',
                    'responseSchema' => [
                        'type' => 'OBJECT',
                        'properties' => [
                            'condition' => [
                                'type' => 'STRING',
                                'enum' => ['spoiled', 'damaged', 'acceptable', 'unclear'],
                            ],
                            'recommendation' => [
                                'type' => 'STRING',
                                'enum' => ['approve_refund', 'manual_review', 'reject'],
                            ],
                            'confidence' => ['type' => 'NUMBER'],
                            'summary' => ['type' => 'STRING'],
                        ],
                        'required' => ['condition', 'recommendation', 'confidence', 'summary'],
                    ],
                ],
            ]);

        if (! $response->successful()) {
            throw new \RuntimeException("Gemini Vision API gagal (HTTP {$response->status()}).");
        }

        $rawText = (string) $response->json('candidates.0.content.parts.0.text', '');
        $parsed = $this->decodeVerdictJson($rawText);

        $verdict = [
            'status' => 'evaluated',
            'source' => 'gemini',
            'model' => $model,
            'condition' => $parsed['condition'] ?? 'unclear',
            'recommendation' => $parsed['recommendation'] ?? 'manual_review',
            'confidence' => isset($parsed['confidence']) ? round((float) $parsed['confidence'], 2) : 0.0,
            'summary' => trim((string) ($parsed['summary'] ?? '')) !== ''
                ? trim((string) $parsed['summary'])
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
Jawab strictly dalam JSON sesuai skema dengan ringkasan bahasa Indonesia yang singkat dan objektif (maksimal 2 kalimat) pada field "summary".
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
    private function decodeVerdictJson(string $rawText): array
    {
        $cleaned = trim($rawText);
        if (str_starts_with($cleaned, '```')) {
            $cleaned = preg_replace('/^```(?:json)?\s*|\s*```$/', '', $cleaned) ?? $cleaned;
        }

        $decoded = json_decode(trim($cleaned), true);

        return is_array($decoded) ? $decoded : [];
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
