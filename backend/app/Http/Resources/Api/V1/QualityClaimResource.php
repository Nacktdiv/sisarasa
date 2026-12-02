<?php

declare(strict_types=1);

namespace App\Http\Resources\Api\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\QualityClaim */
final class QualityClaimResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => (int) $this->id,
            'order_id' => (int) $this->order_id,
            'rating' => $this->rating !== null ? (int) $this->rating : null,
            'buyer_notes' => $this->buyer_notes,
            'refund_requested' => (bool) $this->refund_requested,
            'photo_url' => $this->photo_url,
            'latitude' => $this->latitude !== null ? (float) $this->latitude : null,
            'longitude' => $this->longitude !== null ? (float) $this->longitude : null,
            'ai_verdict_json' => $this->ai_verdict_json,
            'claim_status' => $this->claim_status,
            'resolved_by' => $this->resolved_by !== null ? (int) $this->resolved_by : null,
            'resolved_at' => $this->resolved_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
