<?php

declare(strict_types=1);

namespace App\Support;

use App\Models\Merchant;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Centralizes Haversine distance calculations and delivery fee estimation.
 */
final class Geo
{
    public const MAX_DELIVERY_RADIUS_KM = 15.0;
    private const BASE_DELIVERY_FEE_IDR = 5000.0;
    private const PER_KM_DELIVERY_FEE_IDR = 2000.0;

    /** @var array<string, bool> */
    private static array $postGisCache = [];

    /**
     * Checks whether the active database connection is PostgreSQL with PostGIS installed.
     */
    public static function hasPostGis(): bool
    {
        $connection = DB::connection();
        if ($connection->getDriverName() !== 'pgsql') {
            return false;
        }

        $key = $connection->getName() . ':' . (string) $connection->getDatabaseName();
        if (array_key_exists($key, self::$postGisCache)) {
            return self::$postGisCache[$key];
        }

        try {
            $row = $connection->selectOne(
                "SELECT 1 AS ok FROM pg_extension WHERE extname = 'postgis' LIMIT 1",
            );
            $result = $row !== null;
        } catch (\Throwable) {
            $result = false;
        }

        return self::$postGisCache[$key] = $result;
    }

    public static function distanceKm(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        $earthRadiusKm = 6371.0;
        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lng2 - $lng1);

        $a = sin($dLat / 2) ** 2
            + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;

        return 2 * $earthRadiusKm * asin(min(1.0, sqrt($a)));
    }

    /**
     * @return array{distance_km: float, delivery_fee: float}
     */
    public static function deliveryQuote(Merchant $merchant, float $destLat, float $destLng): array
    {
        $distanceKm = round(self::distanceKm(
            (float) $merchant->latitude,
            (float) $merchant->longitude,
            $destLat,
            $destLng,
        ), 2);

        if ($distanceKm > self::MAX_DELIVERY_RADIUS_KM) {
            throw ValidationException::withMessages([
                'delivery_latitude' => [
                    sprintf(
                        'Jarak antar %.1f km melebihi batas maksimal pesan antar (%.0f km).',
                        $distanceKm,
                        self::MAX_DELIVERY_RADIUS_KM,
                    ),
                ],
            ]);
        }

        $rawFee = self::BASE_DELIVERY_FEE_IDR + ($distanceKm * self::PER_KM_DELIVERY_FEE_IDR);
        $roundedFee = max(self::BASE_DELIVERY_FEE_IDR, round($rawFee / 500.0) * 500.0);

        return [
            'distance_km' => $distanceKm,
            'delivery_fee' => (float) $roundedFee,
        ];
    }
}
