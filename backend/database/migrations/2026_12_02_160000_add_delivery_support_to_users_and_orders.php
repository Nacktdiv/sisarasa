<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $driver = DB::getDriverName();
        if ($driver === 'pgsql') {
            DB::statement('ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check');
            DB::statement("ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role::text = ANY (ARRAY['buyer'::text, 'merchant'::text, 'admin'::text, 'driver'::text]))");
        } else {
            Schema::table('users', function (Blueprint $table) {
                $table->string('role', 32)->default('buyer')->change();
            });
        }

        Schema::table('orders', function (Blueprint $table) {
            $table->string('fulfillment_type', 20)->default('pickup')->after('qr_token');
            $table->string('delivery_status', 30)->nullable()->after('order_status');
            $table->foreignId('driver_id')->nullable()->after('delivery_status')->constrained('users')->nullOnDelete();
            $table->text('delivery_address')->nullable()->after('driver_id');
            $table->decimal('delivery_latitude', 10, 8)->nullable()->after('delivery_address');
            $table->decimal('delivery_longitude', 11, 8)->nullable()->after('delivery_latitude');
            $table->decimal('delivery_fee', 10, 2)->default(0)->after('delivery_longitude');
            $table->text('delivery_notes')->nullable()->after('delivery_fee');
            $table->string('food_condition_status', 40)->nullable()->after('delivery_notes');
            $table->string('food_condition_note', 255)->nullable()->after('food_condition_status');
            $table->decimal('driver_latitude', 10, 8)->nullable()->after('food_condition_note');
            $table->decimal('driver_longitude', 11, 8)->nullable()->after('driver_latitude');
            $table->timestamp('driver_location_updated_at')->nullable()->after('driver_longitude');

            $table->index(['fulfillment_type', 'delivery_status']);
            $table->index(['driver_id', 'delivery_status']);
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropIndex(['fulfillment_type', 'delivery_status']);
            $table->dropIndex(['driver_id', 'delivery_status']);
            $table->dropConstrainedForeignId('driver_id');
            $table->dropColumn([
                'fulfillment_type',
                'delivery_status',
                'delivery_address',
                'delivery_latitude',
                'delivery_longitude',
                'delivery_fee',
                'delivery_notes',
                'food_condition_status',
                'food_condition_note',
                'driver_latitude',
                'driver_longitude',
                'driver_location_updated_at',
            ]);
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check');
            DB::statement("ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role::text = ANY (ARRAY['buyer'::text, 'merchant'::text, 'admin'::text]))");
        }
    }
};
