<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SurpriseBox extends Model
{
    use HasFactory;

    public const ORDER_DAY_LABELS = [
        1 => 'Sen',
        2 => 'Sel',
        3 => 'Rab',
        4 => 'Kam',
        5 => 'Jum',
        6 => 'Sab',
        7 => 'Min',
    ];

    public const STORAGE_CONDITION_LABELS = [
        'chiller_fridge' => 'Kulkas / Chiller (0–4°C)',
        'freezer' => 'Freezer (<0°C)',
        'warm_display' => 'Penghangat / Warmer (>60°C)',
        'closed_room_temp' => 'Wadah Tertutup (Suhu Ruang)',
        'open_display_room_temp' => 'Etalase / Meja Terbuka (Suhu Ruang)',
    ];

    protected $fillable = [
        'merchant_id',
        'title',
        'description',
        'sample_photo_url',
        'edibility_status',
        'quality_score',
        'ai_price_min',
        'ai_price_max',
        'ai_analysis_json',
        'original_price',
        'discount_price',
        'stock_available',
        'packed_at',
        'best_before',
        'order_start_time',
        'order_end_time',
        'order_days',
        'produced_at',
        'storage_condition',
        'storage_detail',
        'is_active',
        'rating_avg',
        'rating_count',
    ];

    protected function casts(): array
    {
        return [
            'original_price' => 'float',
            'discount_price' => 'float',
            'quality_score' => 'integer',
            'ai_price_min' => 'float',
            'ai_price_max' => 'float',
            'ai_analysis_json' => 'array',
            'stock_available' => 'integer',
            'packed_at' => 'datetime',
            'best_before' => 'datetime',
            'order_days' => 'array',
            'produced_at' => 'datetime',
            'is_active' => 'boolean',
            'rating_avg' => 'float',
            'rating_count' => 'integer',
        ];
    }

    /**
     * @return list<int>
     */
    public function normalizedOrderDays(): array
    {
        if (! is_array($this->order_days)) {
            return [];
        }

        $days = array_values(array_unique(array_filter(
            array_map(static fn (mixed $day): int => (int) $day, $this->order_days),
            static fn (int $day): bool => $day >= 1 && $day <= 7,
        )));
        sort($days);

        return $days;
    }

    public function orderStartHm(): ?string
    {
        return $this->formatHm($this->order_start_time);
    }

    public function orderEndHm(): ?string
    {
        return $this->formatHm($this->order_end_time);
    }

    public function hasOrderSchedule(): bool
    {
        return $this->normalizedOrderDays() !== []
            || $this->orderStartHm() !== null
            || $this->orderEndHm() !== null;
    }

    /**
     * Checks whether this product currently accepts customer orders against Asia/Jakarta schedule rules.
     */
    public function isAcceptingOrdersAt(?CarbonInterface $at = null): bool
    {
        $localNow = ($at ?? now())->copy()->setTimezone('Asia/Jakarta');
        $startMinutes = $this->parseTimeMinutes($this->orderStartHm());
        $endMinutes = $this->parseTimeMinutes($this->orderEndHm());
        $nowMinutes = ($localNow->hour * 60) + $localNow->minute;
        $days = $this->normalizedOrderDays();

        $isOvernightAfterMidnight = $startMinutes !== null
            && $endMinutes !== null
            && $startMinutes > $endMinutes
            && $nowMinutes <= $endMinutes;

        if ($days !== []) {
            $effectiveDay = $isOvernightAfterMidnight
                ? $localNow->copy()->subDay()->isoWeekday()
                : $localNow->isoWeekday();

            if (! in_array($effectiveDay, $days, true)) {
                return false;
            }
        }

        if ($startMinutes !== null && $endMinutes !== null) {
            if ($startMinutes <= $endMinutes) {
                return $nowMinutes >= $startMinutes && $nowMinutes <= $endMinutes;
            }

            return $nowMinutes >= $startMinutes || $nowMinutes <= $endMinutes;
        }

        if ($startMinutes !== null) {
            return $nowMinutes >= $startMinutes;
        }

        if ($endMinutes !== null) {
            return $nowMinutes <= $endMinutes;
        }

        return true;
    }

    public function orderScheduleLabel(): string
    {
        $days = $this->normalizedOrderDays();
        $startHm = $this->orderStartHm();
        $endHm = $this->orderEndHm();

        if ($days === [] && $startHm === null && $endHm === null) {
            return 'Setiap Hari · Bebas Jam Pesan';
        }

        if ($days === [] || count($days) === 7) {
            $dayLabel = 'Setiap Hari';
        } elseif ($days === [1, 2, 3, 4, 5]) {
            $dayLabel = 'Sen–Jum';
        } elseif ($days === [6, 7]) {
            $dayLabel = 'Sab–Min';
        } else {
            $dayLabel = implode(', ', array_map(
                static fn (int $d): string => self::ORDER_DAY_LABELS[$d] ?? (string) $d,
                $days,
            ));
        }

        if ($startHm !== null && $endHm !== null) {
            $timeLabel = "{$startHm} - {$endHm} WIB";
        } elseif ($startHm !== null) {
            $timeLabel = "Mulai {$startHm} WIB";
        } elseif ($endHm !== null) {
            $timeLabel = "Hingga {$endHm} WIB";
        } else {
            $timeLabel = 'Bebas Jam Pesan';
        }

        return "{$dayLabel} · {$timeLabel}";
    }

    private function formatHm(?string $raw): ?string
    {
        if (! is_string($raw) || trim($raw) === '') {
            return null;
        }

        $trimmed = trim($raw);
        if (! preg_match('/^(\d{2}):(\d{2})/', $trimmed, $matches)) {
            return null;
        }

        return "{$matches[1]}:{$matches[2]}";
    }

    private function parseTimeMinutes(?string $hm): ?int
    {
        if ($hm === null || ! preg_match('/^(\d{2}):(\d{2})$/', $hm, $matches)) {
            return null;
        }

        return ((int) $matches[1] * 60) + (int) $matches[2];
    }

    public function storageConditionLabel(): ?string
    {
        if (! is_string($this->storage_condition) || $this->storage_condition === '') {
            return null;
        }

        return self::STORAGE_CONDITION_LABELS[$this->storage_condition] ?? $this->storage_condition;
    }

    public function merchant(): BelongsTo
    {
        return $this->belongsTo(Merchant::class);
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class, 'box_id');
    }
}
