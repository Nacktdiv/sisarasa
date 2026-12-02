<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\SurpriseBox;
use Carbon\CarbonImmutable;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

/**
 * Audits daily seller food sample photos via Gemma 4 26B and computes safe price slider bounds.
 * Evaluates food age (produced_at vs current time) and storage conditions to classify edible vs compost/feed.
 */
final class BoxSampleVerificationService
{
    private const EDIBLE_SCORE_THRESHOLD = 60;
    private const MIN_PRICE_FLOOR = 500.0;

    /**
     * Shared validation rules for seller freshness and storage condition inputs.
     *
     * @return array<string, list<string>>
     */
    public static function freshnessValidationRules(bool $required = false): array
    {
        $presence = $required ? 'required' : 'nullable';
        $allowedConditions = implode(',', array_keys(SurpriseBox::STORAGE_CONDITION_LABELS));

        return [
            'produced_at' => [$presence, 'date', 'before_or_equal:now'],
            'storage_condition' => [$presence, 'string', "in:{$allowedConditions}"],
            'storage_detail' => ['nullable', 'string', 'max:200'],
        ];
    }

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
     *   produced_at: string|null,
     *   storage_condition: string|null,
     *   storage_detail: string|null,
     *   ai_analysis: array<string, mixed>
     * }
     */
    public function analyzeSample(
        UploadedFile $photo,
        float $originalPrice,
        ?string $title = null,
        ?string $producedAt = null,
        ?string $storageCondition = null,
        ?string $storageDetail = null,
    ): array {
        $storedPath = $photo->store('box-samples', 'public');
        if ($storedPath === false) {
            throw new \RuntimeException('Gagal menyimpan foto sampel makanan.');
        }

        $photoUrl = '/storage/'.$storedPath;
        $safeOriginal = max(1000.0, $originalPrice);
        $producedIso = $this->normalizeProducedAtIso($producedAt);
        $ageHours = $this->computeAgeHours($producedIso);

        if (! $this->vision->isConfigured()) {
            return $this->buildFallbackResult(
                $photoUrl,
                $safeOriginal,
                'fallback',
                null,
                $producedIso,
                $storageCondition,
                $storageDetail,
                $ageHours,
            );
        }

        $bytes = Storage::disk('public')->get($storedPath);
        if (! is_string($bytes) || $bytes === '') {
            return $this->buildFallbackResult(
                $photoUrl,
                $safeOriginal,
                'fallback',
                'Foto sampel tidak terbaca; menggunakan estimasi rentang harga berdasarkan umur & penyimpanan.',
                $producedIso,
                $storageCondition,
                $storageDetail,
                $ageHours,
            );
        }

        $mimeType = $photo->getMimeType() ?: 'image/jpeg';

        try {
            $result = $this->vision->analyzeImage(
                $bytes,
                $mimeType,
                $this->buildSampleAuditPrompt($safeOriginal, $title, $producedIso, $ageHours, $storageCondition, $storageDetail),
                ['quality_score', 'edibility_status', 'suggested_price_min', 'suggested_price_max', 'summary'],
                55,
            );

            return $this->normalizeAiResult(
                $photoUrl,
                $safeOriginal,
                $result['model'],
                $result['data'],
                $producedIso,
                $storageCondition,
                $storageDetail,
                $ageHours,
            );
        } catch (\Throwable $e) {
            Log::warning('Audit foto sampel penjual via Gemma gagal; gunakan fallback.', [
                'error' => $e->getMessage(),
            ]);

            return $this->buildFallbackResult(
                $photoUrl,
                $safeOriginal,
                'error',
                null,
                $producedIso,
                $storageCondition,
                $storageDetail,
                $ageHours,
            );
        }
    }

    private function buildSampleAuditPrompt(
        float $originalPrice,
        ?string $title,
        ?string $producedIso,
        ?float $ageHours,
        ?string $storageCondition,
        ?string $storageDetail,
    ): string {
        $titleLine = $title !== null && trim($title) !== ''
            ? 'Nama paket: "'.trim($title).'".'
            : 'Nama paket: Paket Pangan Sisa Harian.';
        $priceFormatted = number_format($originalPrice, 0, ',', '.');
        $nowFormatted = now('Asia/Jakarta')->format('Y-m-d H:i').' WIB';
        $producedText = $producedIso !== null
            ? CarbonImmutable::parse($producedIso)->setTimezone('Asia/Jakarta')->format('Y-m-d H:i')." WIB (umur ±{$ageHours} jam hingga sekarang)"
            : 'Tidak dicantumkan.';
        $storageLabel = $storageCondition !== null
            ? (SurpriseBox::STORAGE_CONDITION_LABELS[$storageCondition] ?? $storageCondition)
            : 'Tidak dicantumkan.';
        $detailNote = $storageDetail !== null && trim($storageDetail) !== ''
            ? ' Catatan tempat taruh: '.trim($storageDetail).'.'
            : '';

        return <<<PROMPT
Anda adalah inspektur keamanan dan mutu pangan SisaRasa. Evaluasi foto sampel makanan sebelum penjual memposting paket.
{$titleLine}
Harga normal awal (IDR): Rp {$priceFormatted} (nilai numerik: {$originalPrice}).
Waktu produksi / pembuatan: {$producedText}.
Waktu inspeksi saat ini: {$nowFormatted}.
Kondisi tempat penyimpanan: {$storageLabel}.{$detailNote}

Pertimbangkan umur makanan dari waktu pembuatan sampai sekarang serta cara penyimpanannya untuk memperkirakan apakah makanan masih wajar dimakan atau sudah berisiko basi/rusak.
Tentukan:
1. "quality_score": bilangan bulat 0 sampai 100 (persentase kelayakan konsumsi manusia dari kesegaran visual, umur makanan, dan keamanan tempat simpan).
   - Skor 60..100 = layak makan manusia.
   - Skor 0..59 = tidak layak makan manusia / indikasi basi atau lewat batas aman (hanya cocok untuk pakan ternak atau kompos konsumen).
2. "edibility_status": tepat satu dari "edible" (jika skor >= 60) atau "inedible_compost_feed" (jika skor < 60).
3. "suggested_price_min": bilangan bulat Rupiah batas bawah harga jual wajar (edible umumnya 30%-45% dari harga normal; inedible_compost_feed 5%-20% dari harga normal, minimal 500).
4. "suggested_price_max": bilangan bulat Rupiah batas atas harga jual wajar (harus <= harga normal dan > suggested_price_min).
5. "summary": 1-2 kalimat bahasa Indonesia menjelaskan kondisi makanan saat ini, pengaruh umur & tempat penyimpanan, serta alasan klasifikasi.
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
     *   produced_at: string|null,
     *   storage_condition: string|null,
     *   storage_detail: string|null,
     *   ai_analysis: array<string, mixed>
     * }
     */
    private function normalizeAiResult(
        string $photoUrl,
        float $originalPrice,
        string $model,
        array $parsed,
        ?string $producedIso,
        ?string $storageCondition,
        ?string $storageDetail,
        ?float $ageHours,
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
            'produced_at' => $producedIso,
            'storage_condition' => $storageCondition,
            'storage_detail' => $storageDetail,
            'ai_analysis' => [
                'status' => 'evaluated',
                'source' => 'gemma',
                'model' => $model,
                'quality_score' => $score,
                'edibility_status' => $edibilityStatus,
                'suggested_price_min' => $priceMin,
                'suggested_price_max' => $priceMax,
                'produced_at' => $producedIso,
                'age_hours' => $ageHours,
                'storage_condition' => $storageCondition,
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
     *   produced_at: string|null,
     *   storage_condition: string|null,
     *   storage_detail: string|null,
     *   ai_analysis: array<string, mixed>
     * }
     */
    private function buildFallbackResult(
        string $photoUrl,
        float $originalPrice,
        string $status,
        ?string $customSummary,
        ?string $producedIso,
        ?string $storageCondition,
        ?string $storageDetail,
        ?float $ageHours,
    ): array {
        $score = $this->estimateFallbackScoreFromFreshness($ageHours, $storageCondition);
        $edibilityStatus = $score >= self::EDIBLE_SCORE_THRESHOLD ? 'edible' : 'inedible_compost_feed';
        [$priceMin, $priceMax] = $this->defaultPriceBand($originalPrice, $edibilityStatus);

        $summary = $customSummary ?? ($edibilityStatus === 'edible'
            ? "Evaluasi visual AI sementara tidak tersedia; skor estimasi ({$score}%) dihitung dari umur pangan dan kondisi penyimpanan."
            : "Evaluasi visual AI tidak tersedia; berdasarkan umur (±{$ageHours} jam) dan tempat penyimpanan, produk dinilai berisiko basi (skor {$score}%, pakan/kompos).");

        return [
            'sample_photo_url' => $photoUrl,
            'quality_score' => $score,
            'edibility_status' => $edibilityStatus,
            'suggested_price_min' => $priceMin,
            'suggested_price_max' => $priceMax,
            'produced_at' => $producedIso,
            'storage_condition' => $storageCondition,
            'storage_detail' => $storageDetail,
            'ai_analysis' => [
                'status' => $status,
                'source' => 'fallback',
                'model' => $this->vision->modelName(),
                'quality_score' => $score,
                'edibility_status' => $edibilityStatus,
                'suggested_price_min' => $priceMin,
                'suggested_price_max' => $priceMax,
                'produced_at' => $producedIso,
                'age_hours' => $ageHours,
                'storage_condition' => $storageCondition,
                'summary' => $summary,
            ],
        ];
    }

    private function estimateFallbackScoreFromFreshness(?float $ageHours, ?string $storageCondition): int
    {
        if ($ageHours === null) {
            return 75;
        }

        $safeHoursLimit = match ($storageCondition) {
            'freezer' => 168.0,
            'chiller_fridge' => 48.0,
            'warm_display' => 8.0,
            'closed_room_temp' => 24.0,
            'open_display_room_temp' => 12.0,
            default => 18.0,
        };

        if ($ageHours > $safeHoursLimit) {
            return 35;
        }

        if ($ageHours > ($safeHoursLimit * 0.65)) {
            return 68;
        }

        return 84;
    }

    private function normalizeProducedAtIso(?string $producedAt): ?string
    {
        if ($producedAt === null || trim($producedAt) === '') {
            return null;
        }

        try {
            return CarbonImmutable::parse($producedAt, 'Asia/Jakarta')->toIso8601String();
        } catch (\Throwable) {
            return null;
        }
    }

    private function computeAgeHours(?string $producedIso): ?float
    {
        if ($producedIso === null) {
            return null;
        }

        $produced = CarbonImmutable::parse($producedIso);
        $now = CarbonImmutable::now();
        $minutes = $produced->greaterThan($now) ? 0 : $produced->diffInMinutes($now);

        return round($minutes / 60.0, 1);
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
