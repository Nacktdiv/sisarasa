<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('surprise_boxes', function (Blueprint $table) {
            $table->text('sample_photo_url')->nullable()->after('description');
            $table->string('edibility_status', 32)->default('edible')->after('sample_photo_url');
            $table->unsignedSmallInteger('quality_score')->nullable()->after('edibility_status');
            $table->decimal('ai_price_min', 10, 2)->nullable()->after('quality_score');
            $table->decimal('ai_price_max', 10, 2)->nullable()->after('ai_price_min');
            $table->json('ai_analysis_json')->nullable()->after('ai_price_max');

            $table->index('edibility_status');
        });
    }

    public function down(): void
    {
        Schema::table('surprise_boxes', function (Blueprint $table) {
            $table->dropIndex(['edibility_status']);
            $table->dropColumn([
                'sample_photo_url',
                'edibility_status',
                'quality_score',
                'ai_price_min',
                'ai_price_max',
                'ai_analysis_json',
            ]);
        });
    }
};
