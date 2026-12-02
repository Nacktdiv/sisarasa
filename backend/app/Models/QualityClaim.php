<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class QualityClaim extends Model
{
    use HasFactory;

    protected $fillable = [
        'order_id',
        'rating',
        'buyer_notes',
        'refund_requested',
        'photo_url',
        'latitude',
        'longitude',
        'ai_verdict_json',
        'claim_status',
        'resolved_by',
        'resolved_at',
    ];

    protected function casts(): array
    {
        return [
            'rating' => 'integer',
            'refund_requested' => 'boolean',
            'latitude' => 'float',
            'longitude' => 'float',
            'ai_verdict_json' => 'array',
            'resolved_at' => 'datetime',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }
}
