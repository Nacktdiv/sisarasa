<?php

declare(strict_types=1);

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

/**
 * Audits daily seller food sample photos via Gemma 4 26B and computes safe price slider bounds.
 * Classifies items into human-edible vs inedible (animal feed / compost).
 */
final class BoxSampleVerificationService
{
    private const EDIBLE_SCORE_THRESHOLD = 60;
    private const MIN_PRICE_FLOOR = 500.0;

    public function __construct(
        private readonly GemmaVisionClient $vision,
    ) {}

    /**
     * Stores the seller's sample photo, runs AI quality & price evaluation, and normalizes bounds.
     *
     * @return array{
     *   sample_photo_url: string,
     *   quality_score: int,
     *   edibility_status: 'edible'|'inedible_compost_feed',
     *   suggested_price_min: float,
     *   suggested_price_max: float,
     *   ai_analysis: array<string, mixed>
     * }
     */
    public function analyzeSample(
        UploadedFile $photo,
        float $originalPrice,
        ?string $title = null,
    ): array {
        $storedPath = $photo->store('box-samples', 'public');
        if ($storedPath === false) {
            throw new \RuntimeException('Gagal menyimpan foto sampel makanan.');
        }

        $photoUrl = '/storage/'.$storedPath;
        $safeOriginal = max(1000.0, $originalPrice);

        if (! $this->vision->isConfigured()) {
            return $this->buildFallbackResult(
                $photoUrl,
                $safeOriginal,
                'fallback',
                'GEMINI_API_KEY belum dikonfigurasi; menggunakan estimasi rentang harga standar.',
            );
        }

        $bytes = Storage::disk('public')->get($storedPath);
        if (! is_string($bytes) || $bytes === '') {
            return $this->buildFallbackResult(
                $photoUrl,
                $safeOriginal,
                'fallback',
                'Foto sampel tidak terbaca; menggunakan estimasi rentang harga standar.',
            );
        }

        $mimeType = $photo->getMimeType() ?: 'image/jpeg';

        try {
            $result = $this->vision->analyzeImage(
                $bytes,
                $mimeType,
                $this->buildSampleAuditPrompt($safeOriginal, $title),
                ['quality_score', 'edibility_status', 'suggested_price_min', 'suggested_price_max', 'summary'],
                30,
            );

            return $this->normalizeAiResult($photoUrl, $safeOriginal, $result['model'], $result['data']);
        } catch (\Throwable $e) {
            Log::warning('Audit foto sampel penjual via Gemma gagal; gunakan fallback.', [
                'error' => $e->getMessage(),
            ]);

            return $this->buildFallbackResult(
                $photoUrl,
                $safeOriginal,
                'error',
                'Evaluasi AI sementara tidak tersedia; rentang harga dihitung otomatis secara konservatif.',
            );
        }
    }

    private function buildSampleAuditPrompt(float $originalPrice, ?string $title): string
    {
        $titleLine = $title !== null && trim($title) !== ''
            ? 'Nama paket: "'.trim($title).'".'
            : 'Nama paket: Paket Pangan Sisa Harian.';
        $priceFormatted = number_format($originalPrice, 0, ',', '.');

        return <<<PROMPT
Anda adalah inspektur mutu pangan SisaRasa. Evaluasi foto sampel makanan sebelum penjual memposting paket.
{$titleLine}
Harga normal awal (IDR): Rp {$priceFormatted} (nilai numerik: {$originalPrice}).

Tentukan:
1. "quality_score": bilangan bulat 0 sampai 100 (persentase kelayakan konsumsi manusia berdasarkan kesegaran visual, warna, tekstur, kebersihan, ada/tidaknya jamur/basi).
   - Skor 60..100 = layak makan manusia.
   - Skor 0..59 = tidak layak makan manusia (dapat dimanfaatkan konsumen untuk pakan ternak atau kompos).
2. "edibility_status": tepat satu dari "edible" (jika skor >= 60) atau "inedible_compost_feed" (jika skor < 60).
3. "suggested_price_min": bilangan bulat Rupiah batas bawah harga jual wajar (untuk edible biasanya 30%-45% dari harga normal; untuk inedible_compost_feed sangat murah 5%-20% dari harga normal, minimal 500).
4. "suggested_price_max": bilangan bulat Rupiah batas atas harga jual wajar (harus <= harga normal dan > suggested_price_min).
5. "summary": 1-2 kalimat bahasa Indonesia menjelaskan kondisi makanan, alasan persentase, dan saran pemanfaatan.
PROMPT;
    }

    /**
     * @param  array<string, mixed>  $parsed
     * @return array{
     *   sample_photo_url: string,
     *   quality_score: int,
     *   edibility_status: 'edible'|'inedible_compost_feed',
     *   suggested_price_min: float,
     *   suggested_price_max: float,
     *   ai_analysis: array<string, mixed>
     * }
     */
    private function normalizeAiResult(
        string $photoUrl,
        float $originalPrice,
        string $model,
        array $parsed,
    ): array {
        $hasScore = isset($parsed['quality_score']) && is_numeric($parsed['quality_score']);
        $rawStatus = (string) ($parsed['edibility_status'] ?? '');

        if ($hasScore) {
            $score = max(0, min(100, (int) round((float) $parsed['quality_score'])));
        } elseif ($rawStatus === 'inedible_compost_feed') {
            $score = 35;
        } else {
            $score = 78;
        }

        // Keep score and edibility classification strictly consistent so UI never contradicts itself.
        $edibilityStatus = $score >= self::EDIBLE_SCORE_THRESHOLD ? 'edible' : 'inedible_compost_feed';

        [$defaultMin, $defaultMax] = $this->defaultPriceBand($originalPrice, $edibilityStatus);
        $rawMin = isset($parsed['suggested_price_min']) && is_numeric($parsed['suggested_price_min'])
            ? (float) $parsed['suggested_price_min']
            : $defaultMin;
        $rawMax = isset($parsed['suggested_price_max']) && is_numeric($parsed['suggested_price_max'])
            ? (float) $parsed['suggested_price_max']
            : $defaultMax;

        [$priceMin, $priceMax] = $this->clampPriceBand($rawMin, $rawMax, $originalPrice);

        $summary = trim((string) ($parsed['summary'] ?? ''));
        if ($summary === '') {
            $summary = $edibilityStatus === 'edible'
                ? "Sampel dinilai layak konsumsi ({$score}%). Rentang harga disesuaikan agar menarik penyelamatan pangan."
                : "Sampel dinilai tidak layak konsumsi manusia ({$score}%). Disarankan dijual murah untuk pakan ternak atau kompos.";
        }

        return [
            'sample_photo_url' => $photoUrl,
            'quality_score' => $score,
            'edibility_status' => $edibilityStatus,
            'suggested_price_min' => $priceMin,
            'suggested_price_max' => $priceMax,
            'ai_analysis' => [
                'status' => 'evaluated',
                'source' => 'gemma',
                'model' => $model,
                'quality_score' => $score,
                'edibility_status' => $edibilityStatus,
                'suggested_price_min' => $priceMin,
                'suggested_price_max' => $priceMax,
                'summary' => $summary,
            ],
        ];
    }

    /**
     * @return array{
     *   sample_photo_url: string,
     *   quality_score: int,
     *   edibility_status: 'edible'|'inedible_compost_feed',
     *   suggested_price_min: float,
     *   suggested_price_max: float,
     *   ai_analysis: array<string, mixed>
     * }
     */
    private function buildFallbackResult(
        string $photoUrl,
        float $originalPrice,
        string $status,
        string $summary,
    ): array {
        $score = 75;
        $edibilityStatus = 'edible';
        [$priceMin, $priceMax] = $this->defaultPriceBand($originalPrice, $edibilityStatus);

        return [
            'sample_photo_url' => $photoUrl,
            'quality_score' => $score,
            'edibility_status' => $edibilityStatus,
            'suggested_price_min' => $priceMin,
            'suggested_price_max' => $priceMax,
            'ai_analysis' => [
                'status' => $status,
                'source' => 'fallback',
                'model' => $this->vision->modelName(),
                'quality_score' => $score,
                'edibility_status' => $edibilityStatus,
                'suggested_price_min' => $priceMin,
                'suggested_price_max' => $priceMax,
                'summary' => $summary,
            ],
        ];
    }

    /**
     * @return array{0: float, 1: float}
     */
    private function defaultPriceBand(float $originalPrice, string $edibilityStatus): array
    {
        if ($edibilityStatus === 'inedible_compost_feed') {
            return $this->clampPriceBand($originalPrice * 0.10, $originalPrice * 0.25, $originalPrice);
        }

        return $this->clampPriceBand($originalPrice * 0.30, $originalPrice * 0.50, $originalPrice);
    }

    /**
     * @return array{0: float, 1: float}
     */
    private function clampPriceBand(float $rawMin, float $rawMax, float $originalPrice): array
    {
        $min = $this->roundTo500(max(self::MIN_PRICE_FLOOR, min($rawMin, $originalPrice)));
        $max = $this->roundTo500(max($min, min($rawMax, $originalPrice)));

        if ($max <= $min && $originalPrice >= 1000.0) {
            if ($min + 500.0 <= $originalPrice) {
                $max = $min + 500.0;
            } elseif ($min - 500.0 >= self::MIN_PRICE_FLOOR) {
                $min -= 500.0;
            }
        }

        return [(float) $min, (float) $max];
    }

    private function roundTo500(float $value): float
    {
        return max(self::MIN_PRICE_FLOOR, round($value / 500.0) * 500.0);
    }
}
