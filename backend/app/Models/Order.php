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
        'midtrans_order_id',
        'payment_url',
        'snap_token',
        'payment_attempts',
        'fulfillment_type',
        'payment_status',
        'order_status',
        'delivery_status',
        'driver_id',
        'delivery_address',
        'delivery_latitude',
        'delivery_longitude',
        'delivery_fee',
        'delivery_notes',
        'food_condition_status',
        'food_condition_note',
        'driver_latitude',
        'driver_longitude',
        'driver_location_updated_at',
        'total_paid',
        'locked_until',
        'picked_up_at',
    ];

    protected function casts(): array
    {
        return [
            'total_paid' => 'float',
            'delivery_fee' => 'float',
            'payment_attempts' => 'integer',
            'delivery_latitude' => 'float',
            'delivery_longitude' => 'float',
            'driver_latitude' => 'float',
            'driver_longitude' => 'float',
            'driver_location_updated_at' => 'datetime',
            'locked_until' => 'datetime',
            'picked_up_at' => 'datetime',
        ];
    }

    /**
     * Maps raw payment/order/delivery flags into the canonical 6-stage lifecycle + terminal states.
     */
    public function lifecycleStatus(): string
    {
        if ($this->order_status === 'refunded') {
            return 'direfund';
        }

        if (in_array($this->payment_status, ['failed', 'expired'], true)) {
            return 'kadaluarsa';
        }

        if ($this->payment_status !== 'paid') {
            return 'belum_dibayar';
        }

        if (($this->fulfillment_type ?? 'pickup') === 'delivery') {
            return match ($this->delivery_status) {
                'assigned' => 'diproses',
                'picking_up' => 'diambil',
                'on_the_way' => 'diantar',
                'delivered' => 'diterima',
                default => 'mencari_driver',
            };
        }

        return $this->order_status === 'picked_up' ? 'diterima' : 'diproses';
    }

    public function buyer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function driver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'driver_id');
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
