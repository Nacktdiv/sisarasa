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
        $ratingCount = (int) ($this->rating_count ?? 0);

        return [
            'id' => $this->id,
            'merchant_id' => $this->merchant_id,
            'title' => $this->title,
            'description' => $this->description,
            'sample_photo_url' => $this->sample_photo_url,
            'edibility_status' => $this->edibility_status ?? 'edible',
            'quality_score' => $this->quality_score !== null ? (int) $this->quality_score : null,
            'ai_price_min' => $this->ai_price_min !== null ? (float) $this->ai_price_min : null,
            'ai_price_max' => $this->ai_price_max !== null ? (float) $this->ai_price_max : null,
            'ai_summary' => is_array($this->ai_analysis_json) ? ($this->ai_analysis_json['summary'] ?? null) : null,
            'original_price' => (float) $this->original_price,
            'discount_price' => (float) $this->discount_price,
            'stock_available' => (int) $this->stock_available,
            'sold_count' => (int) ($this->sold_count ?? 0),
            'packed_at' => $this->packed_at?->toIso8601String(),
            'best_before' => $this->best_before?->toIso8601String(),
            'order_start_time' => $this->orderStartHm(),
            'order_end_time' => $this->orderEndHm(),
            'order_days' => $this->normalizedOrderDays(),
            'has_order_schedule' => $this->hasOrderSchedule(),
            'is_order_open_now' => $this->isAcceptingOrdersAt(),
            'order_schedule_label' => $this->orderScheduleLabel(),
            'produced_at' => $this->produced_at?->toIso8601String(),
            'storage_condition' => $this->storage_condition,
            'storage_condition_label' => $this->storageConditionLabel(),
            'storage_detail' => $this->storage_detail,
            'rating_avg' => $ratingCount > 0 && $this->rating_avg !== null ? round((float) $this->rating_avg, 2) : null,
            'rating_count' => $ratingCount,
            'merchant' => new MerchantResource($this->whenLoaded('merchant')),
        ];
    }
}
