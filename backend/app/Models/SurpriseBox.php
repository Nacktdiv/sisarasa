<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SurpriseBox extends Model
{
    use HasFactory;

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
        'is_active',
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
            'is_active' => 'boolean',
        ];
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
