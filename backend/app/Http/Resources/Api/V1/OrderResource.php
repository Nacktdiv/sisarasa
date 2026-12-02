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
            'payment_status' => $this->payment_status,
            'order_status' => $this->order_status,
            'total_paid' => (float) $this->total_paid,
            'coupon_id' => $this->coupon_id !== null ? (int) $this->coupon_id : null,
            'locked_until' => $this->locked_until?->toIso8601String(),
            'picked_up_at' => $this->picked_up_at?->toIso8601String(),
            'quality_claim' => new QualityClaimResource($this->whenLoaded('qualityClaim')),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
