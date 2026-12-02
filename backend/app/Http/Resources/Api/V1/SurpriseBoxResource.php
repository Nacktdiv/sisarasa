<?php

declare(strict_types=1);

namespace App\Http\Resources\Api\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\SurpriseBox */
final class SurpriseBoxResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'merchant_id' => $this->merchant_id,
            'title' => $this->title,
            'description' => $this->description,
            'original_price' => (float) $this->original_price,
            'discount_price' => (float) $this->discount_price,
            'stock_available' => (int) $this->stock_available,
            'packed_at' => $this->packed_at?->toIso8601String(),
            'best_before' => $this->best_before?->toIso8601String(),
            'merchant' => new MerchantResource($this->whenLoaded('merchant')),
        ];
    }
}
