<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Coupon;
use App\Models\Order;
use App\Models\SurpriseBox;
use App\Models\User;
use App\Support\Geo;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Owns atomic box stock locking, coupon application, delivery fee, payment transitions, expiry cleanup, and pickup rewards.
 */
final class OrderCheckoutService
{
    private const LOCK_MINUTES = 15;
    private const PICKUP_POINTS_REWARD = 25;
    private const PICKUP_CO2_REWARD_KG = 1.25;

    public function __construct(
        private readonly MidtransClient $midtrans,
    ) {}

    /**
     * Atomically reserves 1 Surprise Box, creates an Order, and initiates payment.
     *
     * @param  array{fulfillment_type?: string, delivery_address?: string|null, delivery_latitude?: float|null, delivery_longitude?: float|null, delivery_notes?: string|null}  $deliveryOptions
     * @return array{order: Order, payment: array{mode: 'auto_paid'|'snap', redirect_url: string|null, snap_token: string|null}}
     */
    public function reserveBox(
        User $buyer,
        int $boxId,
        ?string $couponCode = null,
        array $deliveryOptions = [],
    ): array {
        $fulfillmentType = ($deliveryOptions['fulfillment_type'] ?? 'pickup') === 'delivery'
            ? 'delivery'
            : 'pickup';

        return DB::transaction(function () use ($buyer, $boxId, $couponCode, $fulfillmentType, $deliveryOptions): array {
            $box = SurpriseBox::query()
                ->with('merchant')
                ->lockForUpdate()
                ->find($boxId);

            if (! $box || ! $box->is_active || ! $box->merchant || ! $box->merchant->is_active) {
                throw ValidationException::withMessages([
                    'box_id' => ['Surprise Box tidak tersedia atau outlet sedang tutup.'],
                ]);
            }

            if ($box->stock_available <= 0) {
                throw ValidationException::withMessages([
                    'box_id' => ['Stok Surprise Box ini baru saja habis.'],
                ]);
            }

            if ($box->best_before !== null && $box->best_before->isPast()) {
                throw ValidationException::withMessages([
                    'box_id' => ['Batas waktu konsumsi Surprise Box ini sudah berakhir.'],
                ]);
            }

            if (! $box->isAcceptingOrdersAt()) {
                throw ValidationException::withMessages([
                    'box_id' => ["Produk '{$box->title}' belum menerima pesanan saat ini ({$box->orderScheduleLabel()})."],
                ]);
            }

            $deliveryFee = 0.0;
            $deliveryAddress = null;
            $deliveryLat = null;
            $deliveryLng = null;
            $deliveryNotes = null;

            if ($fulfillmentType === 'delivery') {
                $deliveryAddress = trim((string) ($deliveryOptions['delivery_address'] ?? ''));
                $deliveryLat = $deliveryOptions['delivery_latitude'] ?? null;
                $deliveryLng = $deliveryOptions['delivery_longitude'] ?? null;

                if ($deliveryAddress === '' || ! is_numeric($deliveryLat) || ! is_numeric($deliveryLng)) {
                    throw ValidationException::withMessages([
                        'delivery_address' => ['Alamat pengantaran dan titik koordinat peta wajib diisi untuk Pesan Antar.'],
                    ]);
                }

                $quote = Geo::deliveryQuote($box->merchant, (float) $deliveryLat, (float) $deliveryLng);
                $deliveryFee = $quote['delivery_fee'];
                $deliveryLat = (float) $deliveryLat;
                $deliveryLng = (float) $deliveryLng;
                $deliveryNotes = isset($deliveryOptions['delivery_notes'])
                    ? trim((string) $deliveryOptions['delivery_notes'])
                    : null;
            }

            $coupon = null;
            $discountedBoxPrice = (float) $box->discount_price;

            if ($couponCode !== null && trim($couponCode) !== '') {
                [$coupon, $discountedBoxPrice] = $this->applyCoupon($couponCode, $discountedBoxPrice);
            }

            $totalPaid = round($discountedBoxPrice + $deliveryFee, 2);

            $box->decrement('stock_available');

            $qrToken = $this->generateUniqueQrToken();

            $order = Order::create([
                'user_id' => $buyer->id,
                'box_id' => $box->id,
                'coupon_id' => $coupon?->id,
                'qr_token' => $qrToken,
                'midtrans_order_id' => $qrToken,
                'payment_attempts' => 1,
                'fulfillment_type' => $fulfillmentType,
                'payment_status' => 'unpaid',
                'order_status' => 'pending',
                'delivery_status' => null,
                'delivery_address' => $deliveryAddress,
                'delivery_latitude' => $deliveryLat,
                'delivery_longitude' => $deliveryLng,
                'delivery_fee' => $deliveryFee,
                'delivery_notes' => $deliveryNotes !== '' ? $deliveryNotes : null,
                'total_paid' => $totalPaid,
                'locked_until' => now()->addMinutes(self::LOCK_MINUTES),
            ]);

            $order->setRelation('surpriseBox', $box);

            $payment = $this->midtrans->createTransaction($order, $buyer, $qrToken);

            $order->update([
                'payment_url' => $payment['redirect_url'],
                'snap_token' => $payment['snap_token'],
            ]);

            if ($payment['mode'] === 'auto_paid') {
                $order = $this->markPaid($order);
            }

            return [
                'order' => $order->fresh(['surpriseBox.merchant', 'driver']),
                'payment' => $payment,
            ];
        });
    }

    /**
     * Assists buyers with unpaid orders by syncing Midtrans status, issuing a fresh retry order_id, or confirming sandbox dev payments.
     *
     * @return array{order: Order, payment: array{mode: string, redirect_url: string|null, snap_token: string|null}}
     */
    public function assistPayment(Order $order, string $action): array
    {
        return DB::transaction(function () use ($order, $action): array {
            $locked = Order::query()
                ->with(['buyer', 'surpriseBox.merchant', 'driver'])
                ->lockForUpdate()
                ->findOrFail($order->id);

            if ($locked->payment_status === 'paid') {
                return [
                    'order' => $locked,
                    'payment' => ['mode' => 'already_paid', 'redirect_url' => null, 'snap_token' => null],
                ];
            }

            if ($locked->payment_status !== 'unpaid') {
                throw ValidationException::withMessages([
                    'payment_status' => ["Pesanan ini berstatus '{$locked->payment_status}' dan tidak dapat dibayar ulang. Silakan buat pesanan baru."],
                ]);
            }

            // Always check Midtrans first in case settlement succeeded but the webhook was delayed or dropped.
            $lookupId = $locked->midtrans_order_id ?: $locked->qr_token;
            $remote = $this->midtrans->fetchTransactionStatus($lookupId);
            if ($remote !== null) {
                $txStatus = (string) ($remote['transaction_status'] ?? '');
                $fraudStatus = (string) ($remote['fraud_status'] ?? '');
                if ($txStatus === 'settlement' || ($txStatus === 'capture' && $fraudStatus !== 'challenge' && $fraudStatus !== 'deny')) {
                    $paid = $this->markPaid($locked)->fresh(['surpriseBox.merchant', 'driver']);

                    return [
                        'order' => $paid,
                        'payment' => ['mode' => 'already_paid', 'redirect_url' => null, 'snap_token' => null],
                    ];
                }
            }

            if ($action === 'sandbox_confirm') {
                if ((bool) config('services.midtrans.is_production', false)) {
                    abort(403, 'Simulasi lunas hanya tersedia di mode pengujian Sandbox.');
                }

                $paid = $this->markPaid($locked)->fresh(['surpriseBox.merchant', 'driver']);

                return [
                    'order' => $paid,
                    'payment' => ['mode' => 'sandbox_paid', 'redirect_url' => null, 'snap_token' => null],
                ];
            }

            if ($action === 'retry_snap') {
                if (! $locked->buyer) {
                    throw ValidationException::withMessages([
                        'order_id' => ['Data pembeli tidak ditemukan untuk membuat transaksi ulang.'],
                    ]);
                }

                $nextAttempt = ((int) ($locked->payment_attempts ?? 1)) + 1;
                $nextMidtransOrderId = "{$locked->qr_token}-R{$nextAttempt}";
                $payment = $this->midtrans->createTransaction($locked, $locked->buyer, $nextMidtransOrderId);

                $locked->update([
                    'midtrans_order_id' => $nextMidtransOrderId,
                    'payment_attempts' => $nextAttempt,
                    'payment_url' => $payment['redirect_url'],
                    'snap_token' => $payment['snap_token'],
                    'locked_until' => now()->addMinutes(self::LOCK_MINUTES),
                ]);

                if ($payment['mode'] === 'auto_paid') {
                    $locked = $this->markPaid($locked);
                }

                return [
                    'order' => $locked->fresh(['surpriseBox.merchant', 'driver']),
                    'payment' => $payment,
                ];
            }

            return [
                'order' => $locked,
                'payment' => [
                    'mode' => $locked->payment_url ? 'snap' : 'pending',
                    'redirect_url' => $locked->payment_url,
                    'snap_token' => $locked->snap_token,
                ],
            ];
        });
    }

    /**
     * Transitions an unpaid order to paid idempotently and queues waiting_driver when delivery.
     */
    public function markPaid(Order $order): Order
    {
        return DB::transaction(function () use ($order): Order {
            $locked = Order::query()->lockForUpdate()->findOrFail($order->id);

            if ($locked->payment_status !== 'unpaid') {
                return $locked;
            }

            $locked->update([
                'payment_status' => 'paid',
                'order_status' => 'paid',
                'delivery_status' => $locked->fulfillment_type === 'delivery' ? 'waiting_driver' : null,
                'locked_until' => null,
            ]);

            return $locked->fresh();
        });
    }

    /**
     * Cancels an unpaid order and restores reserved box stock and coupon quota idempotently.
     */
    public function markFailedOrExpired(Order $order, string $paymentStatus = 'expired'): Order
    {
        return DB::transaction(function () use ($order, $paymentStatus): Order {
            $locked = Order::query()->lockForUpdate()->findOrFail($order->id);

            if ($locked->payment_status !== 'unpaid') {
                return $locked;
            }

            $locked->update([
                'payment_status' => $paymentStatus,
                'locked_until' => null,
            ]);

            SurpriseBox::query()
                ->where('id', $locked->box_id)
                ->increment('stock_available');

            if ($locked->coupon_id !== null) {
                Coupon::query()
                    ->where('id', $locked->coupon_id)
                    ->where('used_count', '>', 0)
                    ->decrement('used_count');
            }

            return $locked->fresh();
        });
    }

    public function releaseExpiredOrders(): int
    {
        $expiredIds = Order::query()
            ->where('payment_status', 'unpaid')
            ->whereNotNull('locked_until')
            ->where('locked_until', '<', now())
            ->pluck('id');

        $released = 0;
        foreach ($expiredIds as $orderId) {
            $order = Order::find($orderId);
            if ($order && $order->payment_status === 'unpaid') {
                $this->markFailedOrExpired($order, 'expired');
                $released++;
            }
        }

        return $released;
    }

    /**
     * Verifies a paid order at pickup and credits Food Hero rewards inside a row lock.
     */
    public function completePickup(Order $order): Order
    {
        return DB::transaction(function () use ($order): Order {
            $locked = Order::query()
                ->with(['buyer', 'surpriseBox'])
                ->lockForUpdate()
                ->findOrFail($order->id);

            if ($locked->fulfillment_type === 'delivery') {
                throw ValidationException::withMessages([
                    'qr_token' => ["Pesanan {$locked->qr_token} adalah Pesan Antar (Delivery) dan diselesaikan oleh kurir."],
                ]);
            }

            if ($locked->order_status === 'picked_up') {
                throw ValidationException::withMessages([
                    'qr_token' => ["Pesanan {$locked->qr_token} sudah diambil sebelumnya."],
                ]);
            }

            if ($locked->order_status === 'refunded') {
                throw ValidationException::withMessages([
                    'qr_token' => ["Pesanan {$locked->qr_token} sudah direfund dan tidak dapat diambil."],
                ]);
            }

            if ($locked->payment_status !== 'paid') {
                throw ValidationException::withMessages([
                    'qr_token' => ["Status pembayaran {$locked->qr_token} masih '{$locked->payment_status}' dan belum lunas."],
                ]);
            }

            $locked->update([
                'order_status' => 'picked_up',
                'picked_up_at' => now(),
            ]);

            $this->awardRescueRewards($locked);

            return $locked->fresh(['buyer', 'surpriseBox']);
        });
    }

    /**
     * Credits Food Hero points, CO2e savings, and monetary savings once a rescue order is completed.
     */
    public function awardRescueRewards(Order $lockedOrder): void
    {
        $buyer = $lockedOrder->buyer;
        if (! $buyer) {
            return;
        }

        $foodPaid = max(0.0, (float) $lockedOrder->total_paid - (float) $lockedOrder->delivery_fee);
        $moneySaved = max(
            0.0,
            (float) ($lockedOrder->surpriseBox?->original_price ?? 0) - $foodPaid,
        );

        $buyer->increment('points_balance', self::PICKUP_POINTS_REWARD);
        $buyer->increment('total_co2_saved', self::PICKUP_CO2_REWARD_KG);
        if ($moneySaved > 0) {
            $buyer->increment('total_money_saved', $moneySaved);
        }
    }

    /**
     * @return array{0: Coupon, 1: float}
     */
    private function applyCoupon(string $couponCode, float $basePrice): array
    {
        $normalized = mb_strtolower(trim($couponCode));

        $coupon = Coupon::query()
            ->whereRaw('LOWER(code) = ?', [$normalized])
            ->lockForUpdate()
            ->first();

        if (! $coupon || ! $coupon->is_active) {
            throw ValidationException::withMessages([
                'coupon_code' => ['Kode kupon tidak ditemukan atau sudah tidak aktif.'],
            ]);
        }

        if ($coupon->expires_at !== null && $coupon->expires_at->isPast()) {
            throw ValidationException::withMessages([
                'coupon_code' => ['Kode kupon sudah melewati masa berlaku.'],
            ]);
        }

        if ($coupon->max_uses !== null && $coupon->used_count >= $coupon->max_uses) {
            throw ValidationException::withMessages([
                'coupon_code' => ['Kuota penggunaan kupon ini sudah habis.'],
            ]);
        }

        if ($basePrice < (float) $coupon->min_purchase) {
            throw ValidationException::withMessages([
                'coupon_code' => ['Total belanja belum memenuhi minimal pembelian kupon ini.'],
            ]);
        }

        $discount = $coupon->discount_type === 'percent'
            ? $basePrice * ((float) $coupon->discount_value / 100.0)
            : (float) $coupon->discount_value;

        $coupon->increment('used_count');

        return [$coupon, max(0.0, round($basePrice - $discount, 2))];
    }

    private function generateUniqueQrToken(): string
    {
        do {
            $token = 'SSR-'.strtoupper(Str::random(8));
        } while (Order::where('qr_token', $token)->exists());

        return $token;
    }
}
