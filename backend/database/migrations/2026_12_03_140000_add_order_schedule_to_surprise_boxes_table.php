<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('surprise_boxes', function (Blueprint $table): void {
            $table->time('order_start_time')->nullable()->after('best_before');
            $table->time('order_end_time')->nullable()->after('order_start_time');
            $table->json('order_days')->nullable()->after('order_end_time');
        });
    }

    public function down(): void
    {
        Schema::table('surprise_boxes', function (Blueprint $table): void {
            $table->dropColumn([
                'order_start_time',
                'order_end_time',
                'order_days',
            ]);
        });
    }
};
