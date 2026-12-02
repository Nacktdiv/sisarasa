<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('surprise_boxes', function (Blueprint $table): void {
            $table->timestamp('produced_at')->nullable()->after('best_before');
            $table->string('storage_condition', 40)->nullable()->after('produced_at');
            $table->string('storage_detail', 200)->nullable()->after('storage_condition');
        });

        Schema::table('orders', function (Blueprint $table): void {
            $table->string('midtrans_order_id', 120)->nullable()->after('qr_token');
            $table->text('payment_url')->nullable()->after('midtrans_order_id');
            $table->string('snap_token', 120)->nullable()->after('payment_url');
            $table->unsignedSmallInteger('payment_attempts')->default(1)->after('snap_token');

            $table->index('midtrans_order_id');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table): void {
            $table->dropIndex(['midtrans_order_id']);
            $table->dropColumn([
                'midtrans_order_id',
                'payment_url',
                'snap_token',
                'payment_attempts',
            ]);
        });

        Schema::table('surprise_boxes', function (Blueprint $table): void {
            $table->dropColumn([
                'produced_at',
                'storage_condition',
                'storage_detail',
            ]);
        });
    }
};
