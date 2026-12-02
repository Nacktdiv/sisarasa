<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\Api\V1\QualityClaimResource;
use App\Models\Order;
use App\Services\QualityClaimService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class QualityClaimController extends Controller
{
    public function store(
        Request $request,
        Order $order,
        QualityClaimService $claims,
    ): JsonResponse {
        if ((int) $order->user_id !== (int) $request->user()->id) {
            return response()->json([
                'message' => 'Anda tidak memiliki akses ke pesanan ini.',
            ], 403);
        }

        $validated = $request->validate([
            'photo' => ['required', 'image', 'max:5120'],
            'rating' => ['required', 'integer', 'between:1,5'],
            'refund_requested' => ['sometimes', 'boolean'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $claim = $claims->submitClaim(
            $request->user(),
            $order,
            $request->file('photo'),
            isset($validated['latitude']) ? (float) $validated['latitude'] : null,
            isset($validated['longitude']) ? (float) $validated['longitude'] : null,
            $validated['notes'] ?? null,
            (int) $validated['rating'],
            $request->boolean('refund_requested'),
        );

        return response()->json([
            'data' => (new QualityClaimResource($claim))->resolve(),
        ], 201);
    }
}
