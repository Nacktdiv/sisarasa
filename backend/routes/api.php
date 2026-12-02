<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\SurpriseBoxController;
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

    Route::post('/auth/register', [AuthController::class, 'register']);
    Route::post('/auth/login', [AuthController::class, 'login']);

    Route::get('/boxes/nearby', [SurpriseBoxController::class, 'nearby']);
    Route::get('/merchants/{merchant}', [SurpriseBoxController::class, 'showMerchant']);

    Route::middleware('auth:sanctum')->group(function (): void {
        Route::get('/user', [AuthController::class, 'me']);
        Route::post('/auth/logout', [AuthController::class, 'logout']);
        Route::post('/merchants/{merchant}/bookmark', [SurpriseBoxController::class, 'toggleBookmark']);
    });
});
