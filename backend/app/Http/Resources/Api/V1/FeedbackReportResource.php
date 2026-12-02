<?php

declare(strict_types=1);

namespace App\Http\Resources\Api\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\FeedbackReport */
final class FeedbackReportResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => (int) $this->id,
            'reporter_role' => $this->reporter_role,
            'category' => $this->category,
            'subject' => $this->subject,
            'message' => $this->message,
            'order_id' => $this->order_id !== null ? (int) $this->order_id : null,
            'status' => $this->status,
            'admin_note' => $this->admin_note,
            'resolved_at' => $this->resolved_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
