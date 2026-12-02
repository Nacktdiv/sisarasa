<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\Api\V1\OrderResource;
use App\Models\Order;
use App\Services\OrderCheckoutService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OrderController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $orders = Order::query()
            ->with(['surpriseBox.merchant', 'qualityClaim'])
            ->where('user_id', $request->user()->id)
            ->latest()
            ->get();

        return response()->json([
            'data' => OrderResource::collection($orders)->resolve(),
        ]);
    }

    public function store(Request $request, OrderCheckoutService $checkout): JsonResponse
    {
        $validated = $request->validate([
            'box_id' => ['required', 'integer', 'exists:surprise_boxes,id'],
            'coupon_code' => ['nullable', 'string', 'max:40'],
        ]);

        $result = $checkout->reserveBox(
            $request->user(),
            (int) $validated['box_id'],
            $validated['coupon_code'] ?? null,
        );

        return response()->json([
            'data' => [
                'order' => (new OrderResource($result['order']))->resolve(),
                'payment' => $result['payment'],
            ],
        ], 201);
    }

    public function show(Request $request, Order $order): JsonResponse
    {
        if ((int) $order->user_id !== (int) $request->user()->id) {
            return response()->json([
                'message' => 'Anda tidak memiliki akses ke pesanan ini.',
            ], 403);
        }

        $order->load(['surpriseBox.merchant', 'qualityClaim']);

        return response()->json([
            'data' => (new OrderResource($order))->resolve(),
        ]);
    }
}
