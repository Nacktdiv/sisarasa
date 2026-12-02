<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('box_id')->constrained('surprise_boxes')->cascadeOnDelete();
            $table->foreignId('coupon_id')->nullable()->constrained()->nullOnDelete();
            $table->string('qr_token', 100)->unique();
            $table->enum('payment_status', ['unpaid', 'paid', 'failed', 'expired'])
                ->default('unpaid');
            $table->enum('order_status', ['pending', 'paid', 'picked_up', 'refunded'])
                ->default('pending');
            $table->decimal('total_paid', 10, 2);
            $table->timestamp('locked_until')->nullable();
            $table->timestamp('picked_up_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'order_status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('orders');
    }
};
