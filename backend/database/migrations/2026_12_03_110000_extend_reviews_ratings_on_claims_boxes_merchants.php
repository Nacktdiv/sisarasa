<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('quality_claims', function (Blueprint $table): void {
            $table->unsignedTinyInteger('rating')->nullable()->after('order_id');
            $table->text('buyer_notes')->nullable()->after('rating');
            $table->boolean('refund_requested')->default(false)->after('buyer_notes');
            $table->foreignId('resolved_by')->nullable()->after('claim_status')->constrained('users')->nullOnDelete();
            $table->timestamp('resolved_at')->nullable()->after('resolved_by');
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE quality_claims DROP CONSTRAINT IF EXISTS quality_claims_claim_status_check');
            DB::statement("ALTER TABLE quality_claims ALTER COLUMN claim_status SET DEFAULT 'none'");
            DB::statement("ALTER TABLE quality_claims ADD CONSTRAINT quality_claims_claim_status_check CHECK (claim_status::text = ANY (ARRAY['none'::character varying, 'pending'::character varying, 'approved'::character varying, 'rejected'::character varying]::text[]))");
        } else {
            Schema::table('quality_claims', function (Blueprint $table): void {
                $table->string('claim_status', 20)->default('none')->change();
            });
        }

        Schema::table('surprise_boxes', function (Blueprint $table): void {
            $table->decimal('rating_avg', 3, 2)->nullable()->after('is_active');
            $table->unsignedInteger('rating_count')->default(0)->after('rating_avg');
        });

        Schema::table('merchants', function (Blueprint $table): void {
            $table->unsignedInteger('rating_count')->default(0)->after('reputation_score');
        });
    }

    public function down(): void
    {
        Schema::table('merchants', function (Blueprint $table): void {
            $table->dropColumn('rating_count');
        });

        Schema::table('surprise_boxes', function (Blueprint $table): void {
            $table->dropColumn(['rating_avg', 'rating_count']);
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE quality_claims DROP CONSTRAINT IF EXISTS quality_claims_claim_status_check');
            DB::statement("ALTER TABLE quality_claims ALTER COLUMN claim_status SET DEFAULT 'pending'");
            DB::statement("ALTER TABLE quality_claims ADD CONSTRAINT quality_claims_claim_status_check CHECK (claim_status::text = ANY (ARRAY['pending'::character varying, 'approved'::character varying, 'rejected'::character varying]::text[]))");
        } else {
            Schema::table('quality_claims', function (Blueprint $table): void {
                $table->enum('claim_status', ['pending', 'approved', 'rejected'])->default('pending')->change();
            });
        }

        Schema::table('quality_claims', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('resolved_by');
            $table->dropColumn([
                'rating',
                'buyer_notes',
                'refund_requested',
                'resolved_at',
            ]);
        });
    }
};
