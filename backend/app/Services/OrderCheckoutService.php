<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Coupon;
use App\Models\Order;
use App\Models\SurpriseBox;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Owns atomic box stock locking, coupon application, payment transitions, expiry cleanup, and pickup rewards.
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
     * @return array{order: Order, payment: array{mode: 'auto_paid'|'snap', redirect_url: string|null, snap_token: string|null}}
     */
    public function reserveBox(User $buyer, int $boxId, ?string $couponCode = null): array
    {
        return DB::transaction(function () use ($buyer, $boxId, $couponCode): array {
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

            $coupon = null;
            $totalPaid = (float) $box->discount_price;

            if ($couponCode !== null && trim($couponCode) !== '') {
                [$coupon, $totalPaid] = $this->applyCoupon($couponCode, $totalPaid);
            }

            $box->decrement('stock_available');

            $order = Order::create([
                'user_id' => $buyer->id,
                'box_id' => $box->id,
                'coupon_id' => $coupon?->id,
                'qr_token' => $this->generateUniqueQrToken(),
                'payment_status' => 'unpaid',
                'order_status' => 'pending',
                'total_paid' => $totalPaid,
                'locked_until' => now()->addMinutes(self::LOCK_MINUTES),
            ]);

            $order->setRelation('surpriseBox', $box);

            $payment = $this->midtrans->createTransaction($order, $buyer);

            if ($payment['mode'] === 'auto_paid') {
                $order = $this->markPaid($order);
            }

            return [
                'order' => $order->fresh(['surpriseBox.merchant']),
                'payment' => $payment,
            ];
        });
    }

    /**
     * Transitions an unpaid order to paid idempotently.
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

            if ($locked->buyer) {
                $moneySaved = max(
                    0.0,
                    (float) ($locked->surpriseBox?->original_price ?? 0) - (float) $locked->total_paid,
                );
                $locked->buyer->increment('points_balance', self::PICKUP_POINTS_REWARD);
                $locked->buyer->increment('total_co2_saved', self::PICKUP_CO2_REWARD_KG);
                if ($moneySaved > 0) {
                    $locked->buyer->increment('total_money_saved', $moneySaved);
                }
            }

            return $locked->fresh(['buyer', 'surpriseBox']);
        });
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
