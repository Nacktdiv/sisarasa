<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\Api\V1\OrderResource;
use App\Models\Order;
use App\Services\DeliveryService;
use App\Services\OrderCheckoutService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OrderController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $orders = Order::query()
            ->with(['surpriseBox.merchant', 'qualityClaim', 'driver'])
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
            'fulfillment_type' => ['nullable', 'in:pickup,delivery'],
            'delivery_address' => ['required_if:fulfillment_type,delivery', 'nullable', 'string', 'max:500'],
            'delivery_latitude' => ['required_if:fulfillment_type,delivery', 'nullable', 'numeric', 'between:-90,90'],
            'delivery_longitude' => ['required_if:fulfillment_type,delivery', 'nullable', 'numeric', 'between:-180,180'],
            'delivery_notes' => ['nullable', 'string', 'max:300'],
        ]);

        $result = $checkout->reserveBox(
            $request->user(),
            (int) $validated['box_id'],
            $validated['coupon_code'] ?? null,
            [
                'fulfillment_type' => $validated['fulfillment_type'] ?? 'pickup',
                'delivery_address' => $validated['delivery_address'] ?? null,
                'delivery_latitude' => isset($validated['delivery_latitude']) ? (float) $validated['delivery_latitude'] : null,
                'delivery_longitude' => isset($validated['delivery_longitude']) ? (float) $validated['delivery_longitude'] : null,
                'delivery_notes' => $validated['delivery_notes'] ?? null,
            ],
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

        $order->load(['surpriseBox.merchant', 'qualityClaim', 'driver']);

        return response()->json([
            'data' => (new OrderResource($order))->resolve(),
        ]);
    }

    public function tracking(Request $request, Order $order, DeliveryService $delivery): JsonResponse
    {
        $userId = (int) $request->user()->id;
        if ((int) $order->user_id !== $userId && (int) $order->driver_id !== $userId) {
            return response()->json([
                'message' => 'Anda tidak memiliki akses untuk memantau pesanan ini.',
            ], 403);
        }

        return response()->json([
            'data' => $delivery->trackingPayload($order),
        ]);
    }

    public function paymentHelp(Request $request, Order $order, OrderCheckoutService $checkout): JsonResponse
    {
        if ((int) $order->user_id !== (int) $request->user()->id) {
            return response()->json([
                'message' => 'Anda tidak memiliki akses untuk memproses pembayaran pesanan ini.',
            ], 403);
        }

        $validated = $request->validate([
            'action' => ['nullable', 'in:sync_status,retry_snap,sandbox_confirm'],
        ]);

        $result = $checkout->assistPayment($order, $validated['action'] ?? 'sync_status');

        return response()->json([
            'data' => [
                'order' => (new OrderResource($result['order']))->resolve(),
                'payment' => $result['payment'],
            ],
        ]);
    }
}
