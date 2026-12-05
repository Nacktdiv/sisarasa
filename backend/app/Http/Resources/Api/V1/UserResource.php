<?php

declare(strict_types=1);

namespace App\Http\Resources\Api\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\User */
final class UserResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'phone' => $this->phone,
            'email' => $this->email,
            'role' => $this->role,
            'avatar_icon' => $this->avatar_icon ?? 'person',
            'points_balance' => (int) $this->points_balance,
            // Cast decimals to float so JSON numbers match TypeScript number contracts.
            'total_co2_saved' => (float) $this->total_co2_saved,
            'total_money_saved' => (float) $this->total_money_saved,
        ];
    }
}
