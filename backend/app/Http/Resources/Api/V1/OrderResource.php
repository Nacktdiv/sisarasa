<?php

declare(strict_types=1);

namespace App\Http\Resources\Api\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Order */
final class OrderResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => (int) $this->id,
            'user_id' => (int) $this->user_id,
            'box_id' => (int) $this->box_id,
            'box' => new SurpriseBoxResource($this->whenLoaded('surpriseBox')),
            'qr_token' => $this->qr_token,
            'fulfillment_type' => $this->fulfillment_type ?? 'pickup',
            'payment_status' => $this->payment_status,
            'order_status' => $this->order_status,
            'delivery_status' => $this->delivery_status,
            'lifecycle_status' => $this->lifecycleStatus(),
            'payment_url' => $this->payment_url,
            'payment_attempts' => (int) ($this->payment_attempts ?? 1),
            'sandbox_payment_enabled' => ! (bool) config('services.midtrans.is_production', false),
            'driver_id' => $this->driver_id !== null ? (int) $this->driver_id : null,
            'driver' => $this->whenLoaded('driver', fn () => $this->driver ? [
                'id' => (int) $this->driver->id,
                'name' => $this->driver->name,
                'phone' => $this->driver->phone,
            ] : null),
            'buyer' => $this->whenLoaded('buyer', fn () => $this->buyer ? [
                'id' => (int) $this->buyer->id,
                'name' => $this->buyer->name,
                'phone' => $this->buyer->phone,
            ] : null),
            'delivery_address' => $this->delivery_address,
            'delivery_latitude' => $this->delivery_latitude !== null ? (float) $this->delivery_latitude : null,
            'delivery_longitude' => $this->delivery_longitude !== null ? (float) $this->delivery_longitude : null,
            'delivery_fee' => (float) ($this->delivery_fee ?? 0),
            'delivery_notes' => $this->delivery_notes,
            'food_condition_status' => $this->food_condition_status,
            'food_condition_note' => $this->food_condition_note,
            'driver_latitude' => $this->driver_latitude !== null ? (float) $this->driver_latitude : null,
            'driver_longitude' => $this->driver_longitude !== null ? (float) $this->driver_longitude : null,
            'driver_location_updated_at' => $this->driver_location_updated_at?->toIso8601String(),
            'total_paid' => (float) $this->total_paid,
            'coupon_id' => $this->coupon_id !== null ? (int) $this->coupon_id : null,
            'locked_until' => $this->locked_until?->toIso8601String(),
            'picked_up_at' => $this->picked_up_at?->toIso8601String(),
            'quality_claim' => new QualityClaimResource($this->whenLoaded('qualityClaim')),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
