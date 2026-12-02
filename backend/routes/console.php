<?php

use App\Services\OrderCheckoutService;
use App\Services\WhatsAppBotService;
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

Artisan::command('whatsapp:send-stock-reminders', function (WhatsAppBotService $bot): void {
    $sent = $bot->sendStockReminder();
    $this->info("Sent {$sent} daily stock reminders.");
})->purpose('Send 19:30 WIB daily surplus stock reminder to active partner outlets');

Schedule::command('orders:release-expired')->everyMinute();
Schedule::command('whatsapp:send-stock-reminders')->dailyAt('19:30')->timezone('Asia/Jakarta');
