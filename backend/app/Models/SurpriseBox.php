<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SurpriseBox extends Model
{
    use HasFactory;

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
            'produced_at' => 'datetime',
            'is_active' => 'boolean',
            'rating_avg' => 'float',
            'rating_count' => 'integer',
        ];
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
