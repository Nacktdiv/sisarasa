<?php

use App\Services\OrderCheckoutService;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('orders:release-expired', function (OrderCheckoutService $checkout): void {
    $released = $checkout->releaseExpiredOrders();
    $this->info("Released {$released} expired unpaid orders.");
})->purpose('Release stock reserved by unpaid orders past their lock window');

Schedule::command('orders:release-expired')->everyMinute();
