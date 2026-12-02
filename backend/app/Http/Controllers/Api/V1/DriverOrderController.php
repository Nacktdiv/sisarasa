<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\Api\V1\OrderResource;
use App\Models\Order;
use App\Services\DeliveryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DriverOrderController extends Controller
{
    public function available(DeliveryService $delivery): JsonResponse
    {
        return response()->json([
            'data' => OrderResource::collection($delivery->availableJobs())->resolve(),
        ]);
    }

    public function active(Request $request, DeliveryService $delivery): JsonResponse
    {
        return response()->json([
            'data' => OrderResource::collection($delivery->driverOrders($request->user()))->resolve(),
        ]);
    }

    public function accept(Request $request, Order $order, DeliveryService $delivery): JsonResponse
    {
        $validated = $request->validate([
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
        ]);

        $accepted = $delivery->acceptOrder(
            $request->user(),
            $order,
            isset($validated['latitude']) ? (float) $validated['latitude'] : null,
            isset($validated['longitude']) ? (float) $validated['longitude'] : null,
        );

        return response()->json([
            'data' => (new OrderResource($accepted))->resolve(),
        ]);
    }

    public function updateLocation(Request $request, Order $order, DeliveryService $delivery): JsonResponse
    {
        $validated = $request->validate([
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
        ]);

        $updated = $delivery->updateDriverLocation(
            $request->user(),
            $order,
            (float) $validated['latitude'],
            (float) $validated['longitude'],
        );

        return response()->json([
            'data' => (new OrderResource($updated))->resolve(),
        ]);
    }

    public function updateStatus(Request $request, Order $order, DeliveryService $delivery): JsonResponse
    {
        $validated = $request->validate([
            'delivery_status' => ['nullable', 'in:picking_up,on_the_way,delivered'],
            'food_condition_status' => ['nullable', 'in:good,fragile,leaking_risk'],
            'food_condition_note' => ['nullable', 'string', 'max:255'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
        ]);

        $updated = $delivery->updateStatusAndCondition(
            $request->user(),
            $order,
            $validated['delivery_status'] ?? null,
            $validated['food_condition_status'] ?? null,
            $validated['food_condition_note'] ?? null,
            isset($validated['latitude']) ? (float) $validated['latitude'] : null,
            isset($validated['longitude']) ? (float) $validated['longitude'] : null,
        );

        return response()->json([
            'data' => (new OrderResource($updated))->resolve(),
        ]);
    }
}
