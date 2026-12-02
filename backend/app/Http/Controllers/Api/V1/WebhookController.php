<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Services\MidtransClient;
use App\Services\OrderCheckoutService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WebhookController extends Controller
{
    public function midtrans(
        Request $request,
        MidtransClient $midtrans,
        OrderCheckoutService $checkout,
    ): JsonResponse {
        $validated = $request->validate([
            'order_id' => ['required', 'string', 'max:100'],
            'status_code' => ['required', 'string', 'max:20'],
            'gross_amount' => ['required', 'string', 'max:30'],
            'signature_key' => ['required', 'string', 'max:256'],
            'transaction_status' => ['required', 'string', 'max:40'],
            'fraud_status' => ['nullable', 'string', 'max:40'],
        ]);

        if (! $midtrans->verifySignature(
            $validated['order_id'],
            $validated['status_code'],
            $validated['gross_amount'],
            $validated['signature_key'],
        )) {
            return response()->json(['message' => 'Invalid signature.'], 403);
        }

        $order = Order::query()
            ->where('midtrans_order_id', $validated['order_id'])
            ->orWhere('qr_token', $validated['order_id'])
            ->first();
        if (! $order) {
            return response()->json(['message' => 'Order not found.'], 404);
        }

        $status = $validated['transaction_status'];
        $fraudStatus = $validated['fraud_status'] ?? null;

        if ($status === 'settlement' || ($status === 'capture' && $fraudStatus !== 'challenge' && $fraudStatus !== 'deny')) {
            $checkout->markPaid($order);
        } elseif ($status === 'expire') {
            $checkout->markFailedOrExpired($order, 'expired');
        } elseif (in_array($status, ['cancel', 'deny'], true)) {
            $checkout->markFailedOrExpired($order, 'failed');
        }

        return response()->json(['status' => 'ok']);
    }
}
