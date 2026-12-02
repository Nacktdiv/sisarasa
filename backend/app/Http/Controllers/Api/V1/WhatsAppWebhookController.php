<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\WhatsAppBotService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WhatsAppWebhookController extends Controller
{
    public function handle(Request $request, WhatsAppBotService $bot): JsonResponse
    {
        $secret = (string) $request->header('X-Webhook-Secret', '');
        if (! $bot->verifyWebhookSecret($secret)) {
            return response()->json(['message' => 'Invalid webhook secret.'], 403);
        }

        $validated = $request->validate([
            'from' => ['required', 'string', 'max:64'],
            'message' => ['required', 'string', 'max:500'],
        ]);

        $result = $bot->handleIncoming(
            $validated['from'],
            $validated['message'],
        );

        if (! $result['matched']) {
            return response()->json(['message' => $result['reply']], 404);
        }

        return response()->json([
            'data' => [
                'command' => $result['command'],
                'merchant_id' => $result['merchant_id'],
                'stock_available' => $result['stock_available'],
                'is_active' => $result['is_active'],
                'reply' => $result['reply'],
            ],
        ]);
    }
}
