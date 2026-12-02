<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Order extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'box_id',
        'coupon_id',
        'qr_token',
        'payment_status',
        'order_status',
        'total_paid',
        'locked_until',
        'picked_up_at',
    ];

    protected function casts(): array
    {
        return [
            'total_paid' => 'float',
            'locked_until' => 'datetime',
            'picked_up_at' => 'datetime',
        ];
    }

    public function buyer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function surpriseBox(): BelongsTo
    {
        return $this->belongsTo(SurpriseBox::class, 'box_id');
    }

    public function coupon(): BelongsTo
    {
        return $this->belongsTo(Coupon::class);
    }

    public function qualityClaim(): HasOne
    {
        return $this->hasOne(QualityClaim::class);
    }
}
