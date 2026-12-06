<?php

declare(strict_types=1);

use App\Support\Geo;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        if (Geo::hasPostGis()) {
            DB::statement(
                'CREATE INDEX IF NOT EXISTS merchants_geography_gist_idx ON merchants USING GIST ((ST_SetSRID(ST_MakePoint(longitude::double precision, latitude::double precision), 4326)::geography))',
            );
        }
    }

    public function down(): void
    {
        if (Geo::hasPostGis()) {
            DB::statement('DROP INDEX IF EXISTS merchants_geography_gist_idx');
        }
    }
};
