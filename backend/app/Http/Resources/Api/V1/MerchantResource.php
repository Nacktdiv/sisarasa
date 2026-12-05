<?php

declare(strict_types=1);

namespace App\Http\Resources\Api\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin \App\Models\Merchant
 *
 * @property float|null $distance_km
 * @property bool|null $is_bookmarked
 */
final class MerchantResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $ratingCount = (int) ($this->rating_count ?? 0);

        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'store_name' => $this->store_name,
            'address' => $this->address,
            'latitude' => (float) $this->latitude,
            'longitude' => (float) $this->longitude,
            'distance_km' => $this->when(
                isset($this->distance_km),
                fn () => round((float) $this->distance_km, 2),
            ),
            'halal_status' => $this->halal_status,
            'halal_cert_number' => $this->halal_cert_number,
            'halal_cert_document_url' => $this->halal_cert_document_path,
            'pickup_start_time' => $this->pickup_start_time,
            'pickup_end_time' => $this->pickup_end_time,
            'reputation_score' => $ratingCount > 0 ? round((float) $this->reputation_score, 2) : 0.0,
            'rating_count' => $ratingCount,
            'is_bookmarked' => (bool) ($this->is_bookmarked ?? false),
        ];
    }
}
