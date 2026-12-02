<?php

use App\Http\Controllers\Web\AuthController;
use App\Http\Controllers\Web\PortalController;
use Illuminate\Support\Facades\Route;

Route::get('/login', [AuthController::class, 'showLogin'])->name('login');
Route::post('/login', [AuthController::class, 'login'])
    ->middleware('throttle:auth')
    ->name('login.attempt');
Route::post('/logout', [AuthController::class, 'logout'])
    ->middleware('auth')
    ->name('logout');

Route::middleware(['auth', 'portal.role:merchant'])->group(function (): void {
    Route::get('/', [PortalController::class, 'dashboard'])->name('dashboard');
    Route::get('/pesanan', [PortalController::class, 'ordersIndex'])->name('orders.index');
    Route::patch('/merchants/{merchant}/toggle-active', [PortalController::class, 'toggleMerchantActive'])
        ->name('merchants.toggle-active');
    Route::post('/pickup/verify', [PortalController::class, 'verifyPickup'])->name('pickup.verify');

    Route::get('/stok', [PortalController::class, 'stockIndex'])->name('stock.index');
    Route::post('/stok/analyze-sample', [PortalController::class, 'analyzeBoxSample'])->name('stock.analyze-sample');
    Route::post('/stok', [PortalController::class, 'storeBox'])->name('stock.store');
    Route::patch('/stok/{box}', [PortalController::class, 'updateBox'])->name('stock.update');
    Route::delete('/stok/{box}', [PortalController::class, 'destroyBox'])->name('stock.destroy');
    Route::patch('/klaim/{claim}', [PortalController::class, 'updateClaim'])->name('claims.update');

    Route::get('/laporan-mitra', [PortalController::class, 'merchantFeedbackIndex'])->name('merchant-feedback.index');
    Route::post('/laporan-mitra', [PortalController::class, 'storeMerchantFeedback'])->name('merchant-feedback.store');
});

Route::middleware(['auth', 'portal.role:admin'])->group(function (): void {
    Route::get('/kemitraan', [PortalController::class, 'merchantsIndex'])->name('merchants.index');
    Route::patch('/kemitraan/{merchant}/halal', [PortalController::class, 'updateMerchantHalal'])
        ->name('merchants.halal');

    Route::get('/analitik', [PortalController::class, 'analyticsIndex'])->name('analytics.index');
    Route::get('/analitik/export', [PortalController::class, 'exportAnalytics'])->name('analytics.export');

    Route::get('/laporan', [PortalController::class, 'adminFeedbackIndex'])->name('feedback.index');
    Route::patch('/laporan/{report}', [PortalController::class, 'updateFeedbackReport'])->name('feedback.update');
});
