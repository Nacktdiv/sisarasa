<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\DriverOrderController;
use App\Http\Controllers\Api\V1\FeedbackReportController;
use App\Http\Controllers\Api\V1\OrderController;
use App\Http\Controllers\Api\V1\QualityClaimController;
use App\Http\Controllers\Api\V1\SurpriseBoxController;
use App\Http\Controllers\Api\V1\WebhookController;
use App\Http\Controllers\Api\V1\WhatsAppWebhookController;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    Route::get('/health', function () {
        $dbStatus = 'ok';
        try {
            DB::connection()->getPdo();
        } catch (\Throwable) {
            $dbStatus = 'unavailable';
        }

        return response()->json([
            'status' => 'ok',
            'service' => 'sisarasa-api',
            'timestamp' => now()->toIso8601String(),
            'database' => $dbStatus,
        ]);
    });

    Route::middleware('throttle:auth')->group(function (): void {
        Route::post('/auth/register', [AuthController::class, 'register']);
        Route::post('/auth/login', [AuthController::class, 'login']);
    });

    Route::get('/boxes/nearby', [SurpriseBoxController::class, 'nearby']);
    Route::get('/boxes/{box}/delivery-quote', [SurpriseBoxController::class, 'deliveryQuote']);
    Route::get('/merchants/{merchant}', [SurpriseBoxController::class, 'showMerchant']);

    Route::middleware('throttle:webhooks')->group(function (): void {
        Route::post('/webhooks/midtrans', [WebhookController::class, 'midtrans']);
        Route::post('/webhooks/whatsapp', [WhatsAppWebhookController::class, 'handle']);
    });

    Route::middleware('auth:sanctum')->group(function (): void {
        Route::get('/user', [AuthController::class, 'me']);
        Route::patch('/user/profile', [AuthController::class, 'updateProfile']);
        Route::patch('/user/password', [AuthController::class, 'updatePassword']);
        Route::post('/auth/logout', [AuthController::class, 'logout']);
        Route::post('/merchants/{merchant}/bookmark', [SurpriseBoxController::class, 'toggleBookmark']);

        Route::get('/orders', [OrderController::class, 'index']);
        Route::get('/orders/{order}', [OrderController::class, 'show']);
        Route::get('/orders/{order}/tracking', [OrderController::class, 'tracking']);
        Route::post('/orders/{order}/payment-help', [OrderController::class, 'paymentHelp']);
        Route::get('/feedback', [FeedbackReportController::class, 'index']);
        Route::post('/feedback', [FeedbackReportController::class, 'store']);

        Route::middleware('api.role:merchant')->group(function (): void {
            Route::post('/merchant/boxes/analyze-sample', [SurpriseBoxController::class, 'analyzeSample']);
        });

        Route::middleware('api.role:driver')->prefix('driver')->group(function (): void {
            Route::get('/orders/available', [DriverOrderController::class, 'available']);
            Route::get('/orders/active', [DriverOrderController::class, 'active']);
            Route::post('/orders/{order}/accept', [DriverOrderController::class, 'accept']);
            Route::patch('/orders/{order}/location', [DriverOrderController::class, 'updateLocation']);
            Route::patch('/orders/{order}/status', [DriverOrderController::class, 'updateStatus']);
        });

        Route::middleware('throttle:checkout')->group(function (): void {
            Route::post('/orders', [OrderController::class, 'store']);
            Route::post('/orders/{order}/claims', [QualityClaimController::class, 'store']);
        });
    });
});
