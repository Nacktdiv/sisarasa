<?php

use App\Http\Controllers\Web\PortalController;
use Illuminate\Support\Facades\Route;

Route::get('/', [PortalController::class, 'dashboard'])->name('dashboard');
Route::patch('/merchants/{merchant}/toggle-active', [PortalController::class, 'toggleMerchantActive'])
    ->name('merchants.toggle-active');
Route::post('/pickup/verify', [PortalController::class, 'verifyPickup'])->name('pickup.verify');

Route::get('/stok', [PortalController::class, 'stockIndex'])->name('stock.index');
Route::post('/stok', [PortalController::class, 'storeBox'])->name('stock.store');
Route::patch('/stok/{box}', [PortalController::class, 'updateBox'])->name('stock.update');
Route::delete('/stok/{box}', [PortalController::class, 'destroyBox'])->name('stock.destroy');

Route::get('/kemitraan', [PortalController::class, 'merchantsIndex'])->name('merchants.index');
Route::patch('/kemitraan/{merchant}/halal', [PortalController::class, 'updateMerchantHalal'])
    ->name('merchants.halal');

Route::get('/analitik', [PortalController::class, 'analyticsIndex'])->name('analytics.index');
Route::get('/analitik/export', [PortalController::class, 'exportAnalytics'])->name('analytics.export');
Route::patch('/klaim/{claim}', [PortalController::class, 'updateClaim'])->name('claims.update');
