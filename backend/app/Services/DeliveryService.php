<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Order;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Manages delivery job assignment, driver GPS telemetry, food condition updates, and delivery completion.
 */
final class DeliveryService
{
    private const VALID_TRANSITIONS = [
        'assigned' => ['picking_up'],
        'picking_up' => ['on_the_way'],
        'on_the_way' => ['delivered'],
    ];

    public function __construct(
        private readonly OrderCheckoutService $checkout,
    ) {}

    /**
     * @return Collection<int, Order>
     */
    public function availableJobs(): Collection
    {
        return Order::query()
            ->with(['surpriseBox.merchant', 'buyer:id,name,phone'])
            ->where('fulfillment_type', 'delivery')
            ->where('payment_status', 'paid')
            ->where('delivery_status', 'waiting_driver')
            ->whereNull('driver_id')
            ->latest()
            ->get();
    }

    /**
     * @return Collection<int, Order>
     */
    public function driverOrders(User $driver): Collection
    {
        return Order::query()
            ->with(['surpriseBox.merchant', 'buyer:id,name,phone'])
            ->where('fulfillment_type', 'delivery')
            ->where('driver_id', $driver->id)
            ->orderByRaw("CASE WHEN delivery_status = 'delivered' THEN 1 ELSE 0 END")
            ->latest()
            ->get();
    }

    public function acceptOrder(
        User $driver,
        Order $order,
        ?float $driverLat = null,
        ?float $driverLng = null,
    ): Order {
        return DB::transaction(function () use ($driver, $order, $driverLat, $driverLng): Order {
            $locked = Order::query()
                ->with(['surpriseBox.merchant', 'buyer:id,name,phone'])
                ->lockForUpdate()
                ->findOrFail($order->id);

            if ($locked->fulfillment_type !== 'delivery' || $locked->payment_status !== 'paid') {
                throw ValidationException::withMessages([
                    'order_id' => ['Pesanan ini tidak tersedia untuk pengantaran kurir.'],
                ]);
            }

            if ($locked->driver_id !== null || $locked->delivery_status !== 'waiting_driver') {
                throw ValidationException::withMessages([
                    'order_id' => ['Pesanan ini sudah diambil oleh kurir lain.'],
                ]);
            }

            $locked->update([
                'driver_id' => $driver->id,
                'delivery_status' => 'assigned',
                'food_condition_status' => $locked->food_condition_status ?? 'good',
                'food_condition_note' => $locked->food_condition_note ?? 'Kurir menuju outlet untuk mengambil paket.',
                'driver_latitude' => $driverLat,
                'driver_longitude' => $driverLng,
                'driver_location_updated_at' => $driverLat !== null && $driverLng !== null ? now() : null,
            ]);

            return $locked->fresh(['surpriseBox.merchant', 'buyer', 'driver']);
        });
    }

    public function updateDriverLocation(User $driver, Order $order, float $lat, float $lng): Order
    {
        $this->assertDriverOwnsActiveOrder($driver, $order);

        $order->update([
            'driver_latitude' => $lat,
            'driver_longitude' => $lng,
            'driver_location_updated_at' => now(),
        ]);

        return $order->fresh(['surpriseBox.merchant', 'buyer', 'driver']);
    }

    public function updateStatusAndCondition(
        User $driver,
        Order $order,
        ?string $nextStatus = null,
        ?string $conditionStatus = null,
        ?string $conditionNote = null,
        ?float $driverLat = null,
        ?float $driverLng = null,
    ): Order {
        return DB::transaction(function () use (
            $driver,
            $order,
            $nextStatus,
            $conditionStatus,
            $conditionNote,
            $driverLat,
            $driverLng,
        ): Order {
            $locked = Order::query()
                ->with(['buyer', 'surpriseBox.merchant', 'driver'])
                ->lockForUpdate()
                ->findOrFail($order->id);

            $this->assertDriverOwnsActiveOrder($driver, $locked);

            $updates = [];

            if ($nextStatus !== null && $nextStatus !== $locked->delivery_status) {
                $allowed = self::VALID_TRANSITIONS[$locked->delivery_status ?? ''] ?? [];
                if (! in_array($nextStatus, $allowed, true)) {
                    throw ValidationException::withMessages([
                        'delivery_status' => ["Transisi status dari '{$locked->delivery_status}' ke '{$nextStatus}' tidak diizinkan."],
                    ]);
                }
                $updates['delivery_status'] = $nextStatus;
            }

            if ($conditionStatus !== null) {
                $updates['food_condition_status'] = $conditionStatus;
            }

            if ($conditionNote !== null) {
                $updates['food_condition_note'] = trim($conditionNote) !== '' ? trim($conditionNote) : null;
            }

            if ($driverLat !== null && $driverLng !== null) {
                $updates['driver_latitude'] = $driverLat;
                $updates['driver_longitude'] = $driverLng;
                $updates['driver_location_updated_at'] = now();
            }

            if (($updates['delivery_status'] ?? null) === 'delivered') {
                $updates['order_status'] = 'picked_up';
                $updates['picked_up_at'] = now();
                $updates['food_condition_note'] ??= 'Paket telah tiba dan diserahkan kepada pembeli.';
            }

            if ($updates !== []) {
                $locked->update($updates);
            }

            if (($updates['delivery_status'] ?? null) === 'delivered') {
                $this->checkout->awardRescueRewards($locked);
            }

            return $locked->fresh(['surpriseBox.merchant', 'buyer', 'driver', 'qualityClaim']);
        });
    }

    /**
     * @return array<string, mixed>
     */
    public function trackingPayload(Order $order): array
    {
        $order->loadMissing(['surpriseBox.merchant', 'driver']);
        $merchant = $order->surpriseBox?->merchant;

        return [
            'order_id' => (int) $order->id,
            'qr_token' => $order->qr_token,
            'fulfillment_type' => $order->fulfillment_type,
            'payment_status' => $order->payment_status,
            'order_status' => $order->order_status,
            'delivery_status' => $order->delivery_status,
            'lifecycle_status' => $order->lifecycleStatus(),
            'payment_url' => $order->payment_url,
            'sandbox_payment_enabled' => ! (bool) config('services.midtrans.is_production', false),
            'food_condition_status' => $order->food_condition_status,
            'food_condition_note' => $order->food_condition_note,
            'delivery_address' => $order->delivery_address,
            'delivery_fee' => (float) $order->delivery_fee,
            'merchant' => $merchant ? [
                'id' => (int) $merchant->id,
                'store_name' => $merchant->store_name,
                'address' => $merchant->address,
                'latitude' => (float) $merchant->latitude,
                'longitude' => (float) $merchant->longitude,
            ] : null,
            'destination' => [
                'latitude' => $order->delivery_latitude !== null ? (float) $order->delivery_latitude : null,
                'longitude' => $order->delivery_longitude !== null ? (float) $order->delivery_longitude : null,
                'address' => $order->delivery_address,
            ],
            'driver' => $order->driver ? [
                'id' => (int) $order->driver->id,
                'name' => $order->driver->name,
                'phone' => $order->driver->phone,
                'latitude' => $order->driver_latitude !== null ? (float) $order->driver_latitude : null,
                'longitude' => $order->driver_longitude !== null ? (float) $order->driver_longitude : null,
                'location_updated_at' => $order->driver_location_updated_at?->toIso8601String(),
            ] : null,
            'picked_up_at' => $order->picked_up_at?->toIso8601String(),
        ];
    }

    private function assertDriverOwnsActiveOrder(User $driver, Order $order): void
    {
        if ((int) $order->driver_id !== (int) $driver->id) {
            throw ValidationException::withMessages([
                'order_id' => ['Pesanan pengantaran ini bukan milik akun kurir Anda.'],
            ]);
        }

        if ($order->delivery_status === 'delivered') {
            throw ValidationException::withMessages([
                'delivery_status' => ['Pengantaran pesanan ini sudah selesai.'],
            ]);
        }
    }
}
