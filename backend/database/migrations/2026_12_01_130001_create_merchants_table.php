<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('merchants', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('store_name', 100);
            $table->text('address')->nullable();
            $table->decimal('latitude', 10, 8);
            $table->decimal('longitude', 11, 8);
            $table->enum('halal_status', ['verified_mui', 'self_declare', 'non_halal'])
                ->default('self_declare');
            $table->string('halal_cert_number', 50)->nullable();
            $table->string('halal_cert_document_path')->nullable();
            $table->string('whatsapp_number', 20)->nullable();
            $table->time('pickup_start_time');
            $table->time('pickup_end_time');
            $table->decimal('reputation_score', 3, 2)->default(5.00);
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index(['latitude', 'longitude']);
            $table->index('halal_status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('merchants');
    }
};
