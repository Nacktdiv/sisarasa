<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Order;
use App\Models\User;
use Illuminate\Support\Facades\Http;

/**
 * Encapsulates Midtrans Snap HTTP integration and webhook SHA-512 verification.
 * Falls back to auto-paid sandbox mode when MIDTRANS_SERVER_KEY is empty.
 */
final class MidtransClient
{
    /**
     * @return array{mode: 'auto_paid'|'snap', redirect_url: string|null, snap_token: string|null}
     */
    public function createTransaction(Order $order, User $buyer): array
    {
        $serverKey = trim((string) config('services.midtrans.server_key', ''));
        if ($serverKey === '') {
            return [
                'mode' => 'auto_paid',
                'redirect_url' => null,
                'snap_token' => null,
            ];
        }

        $isProduction = (bool) config('services.midtrans.is_production', false);
        $endpoint = $isProduction
            ? 'https://app.midtrans.com/snap/v1/transactions'
            : 'https://app.sandbox.midtrans.com/snap/v1/transactions';

        $grossAmount = max(1, (int) round((float) $order->total_paid));

        $response = Http::withBasicAuth($serverKey, '')
            ->acceptJson()
            ->timeout(15)
            ->post($endpoint, [
                'transaction_details' => [
                    'order_id' => $order->qr_token,
                    'gross_amount' => $grossAmount,
                ],
                'customer_details' => [
                    'first_name' => $buyer->name,
                    'email' => $buyer->email,
                    'phone' => $buyer->phone,
                ],
                'item_details' => [
                    [
                        'id' => (string) $order->box_id,
                        'price' => $grossAmount,
                        'quantity' => 1,
                        'name' => mb_substr($order->surpriseBox?->title ?? 'Surprise Box SisaRasa', 0, 50),
                    ],
                ],
            ]);

        if (! $response->successful()) {
            throw new \RuntimeException('Gagal membuat transaksi pembayaran Midtrans.');
        }

        return [
            'mode' => 'snap',
            'redirect_url' => $response->json('redirect_url'),
            'snap_token' => $response->json('token'),
        ];
    }

    public function verifySignature(
        string $orderId,
        string $statusCode,
        string $grossAmount,
        string $signatureKey,
    ): bool {
        $serverKey = trim((string) config('services.midtrans.server_key', ''));
        if ($serverKey === '') {
            return false;
        }

        $expected = hash('sha512', $orderId.$statusCode.$grossAmount.$serverKey);

        return hash_equals($expected, $signatureKey);
    }
}
