<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\Api\V1\MerchantResource;
use App\Http\Resources\Api\V1\SurpriseBoxResource;
use App\Models\Bookmark;
use App\Models\Merchant;
use App\Models\Order;
use App\Models\QualityClaim;
use App\Models\SurpriseBox;
use App\Services\BoxSampleVerificationService;
use App\Support\Geo;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class SurpriseBoxController extends Controller
{
    public function nearby(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'lat' => ['required', 'numeric', 'between:-90,90'],
            'lng' => ['required', 'numeric', 'between:-180,180'],
            'radius' => ['nullable', 'numeric', 'min:0.5', 'max:25'],
            'halal_status' => ['nullable', 'in:verified_mui,self_declare,non_halal'],
            'edibility_status' => ['nullable', 'in:edible,inedible_compost_feed'],
            'open_now' => ['nullable', 'boolean'],
            'q' => ['nullable', 'string', 'max:80'],
        ]);

        $userLat = (float) $validated['lat'];
        $userLng = (float) $validated['lng'];
        $radiusKm = (float) ($validated['radius'] ?? 3.0);
        $halalStatus = $validated['halal_status'] ?? null;
        $edibilityStatus = $validated['edibility_status'] ?? null;
        $search = isset($validated['q']) ? mb_strtolower(trim($validated['q'])) : '';

        $bookmarkedIds = $this->bookmarkedMerchantIds($request);
        $usePostGis = DB::connection()->getDriverName() === 'pgsql';

        // Use PostGIS ST_DWithin with geography cast on PostgreSQL; fall back to Haversine for SQLite tests.
        $boxes = SurpriseBox::query()
            ->with('merchant')
            ->where('is_active', true)
            ->where('stock_available', '>', 0)
            ->when(
                $edibilityStatus !== null,
                fn ($query) => $query->where('edibility_status', $edibilityStatus),
            )
            ->whereHas('merchant', function ($query) use ($halalStatus, $usePostGis, $userLng, $userLat, $radiusKm): void {
                $query->where('is_active', true);
                if ($halalStatus !== null) {
                    $query->where('halal_status', $halalStatus);
                }
                if ($usePostGis) {
                    $query->whereRaw(
                        'ST_DWithin(ST_SetSRID(ST_MakePoint(longitude::double precision, latitude::double precision), 4326)::geography, ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography, ?)',
                        [$userLng, $userLat, $radiusKm * 1000.0],
                    );
                }
            })
            ->get()
            ->filter(function (SurpriseBox $box) use ($search): bool {
                if ($search === '') {
                    return true;
                }
                $haystack = mb_strtolower(implode(' ', [
                    $box->title,
                    $box->description ?? '',
                    $box->merchant->store_name,
                ]));

                return str_contains($haystack, $search);
            })
            ->map(function (SurpriseBox $box) use ($userLat, $userLng, $bookmarkedIds): SurpriseBox {
                $box->merchant->setAttribute('distance_km', Geo::distanceKm(
                    $userLat,
                    $userLng,
                    $box->merchant->latitude,
                    $box->merchant->longitude,
                ));
                $box->merchant->setAttribute(
                    'is_bookmarked',
                    in_array($box->merchant_id, $bookmarkedIds, true),
                );

                return $box;
            })
            ->filter(fn (SurpriseBox $box) => (float) $box->merchant->getAttribute('distance_km') <= $radiusKm)
            ->when(
                $request->boolean('open_now'),
                fn ($collection) => $collection->filter(fn (SurpriseBox $box) => $box->isAcceptingOrdersAt()),
            )
            ->sortBy(
                fn (SurpriseBox $box) => ($box->isAcceptingOrdersAt() ? 0.0 : 100000.0)
                    + (float) $box->merchant->getAttribute('distance_km'),
            )
            ->values();

        $this->attachLiveMetrics($boxes);

        return response()->json([
            'data' => SurpriseBoxResource::collection($boxes)->resolve(),
            'meta' => [
                'radius_km' => $radiusKm,
                'count' => $boxes->count(),
            ],
        ]);
    }

    public function showMerchant(Request $request, Merchant $merchant): JsonResponse
    {
        if (! $merchant->is_active) {
            return response()->json([
                'message' => 'Outlet tidak ditemukan atau sedang tidak aktif.',
            ], 404);
        }

        $validated = $request->validate([
            'lat' => ['nullable', 'numeric', 'between:-90,90'],
            'lng' => ['nullable', 'numeric', 'between:-180,180'],
        ]);

        if (isset($validated['lat'], $validated['lng'])) {
            $merchant->setAttribute('distance_km', Geo::distanceKm(
                (float) $validated['lat'],
                (float) $validated['lng'],
                $merchant->latitude,
                $merchant->longitude,
            ));
        }

        $bookmarkedIds = $this->bookmarkedMerchantIds($request);
        $merchant->setAttribute('is_bookmarked', in_array($merchant->id, $bookmarkedIds, true));

        $boxes = $merchant->surpriseBoxes()
            ->where('is_active', true)
            ->orderByRaw('CASE WHEN stock_available > 0 THEN 0 ELSE 1 END')
            ->orderBy('title')
            ->get();

        $this->attachLiveMetrics($boxes, $merchant);

        return response()->json([
            'data' => [
                'merchant' => (new MerchantResource($merchant))->resolve(),
                'boxes' => SurpriseBoxResource::collection($boxes)->resolve(),
            ],
        ]);
    }

    public function toggleBookmark(Request $request, Merchant $merchant): JsonResponse
    {
        if (! $merchant->is_active) {
            return response()->json([
                'message' => 'Outlet tidak ditemukan atau sedang tidak aktif.',
            ], 404);
        }

        $userId = $request->user()->id;
        $existing = Bookmark::where('user_id', $userId)
            ->where('merchant_id', $merchant->id)
            ->first();

        if ($existing) {
            $existing->delete();
            $isBookmarked = false;
        } else {
            Bookmark::create([
                'user_id' => $userId,
                'merchant_id' => $merchant->id,
            ]);
            $isBookmarked = true;
        }

        return response()->json([
            'data' => [
                'merchant_id' => $merchant->id,
                'is_bookmarked' => $isBookmarked,
            ],
        ]);
    }

    public function analyzeSample(Request $request, BoxSampleVerificationService $verifier): JsonResponse
    {
        $validated = $request->validate(array_merge([
            'photo' => ['required', 'image', 'max:5120'],
            'original_price' => ['required', 'numeric', 'min:1000', 'max:10000000'],
            'title' => ['nullable', 'string', 'max:100'],
        ], BoxSampleVerificationService::freshnessValidationRules(false)));

        $result = $verifier->analyzeSample(
            $request->file('photo'),
            (float) $validated['original_price'],
            $validated['title'] ?? null,
            $validated['produced_at'] ?? null,
            $validated['storage_condition'] ?? null,
            $validated['storage_detail'] ?? null,
        );

        return response()->json([
            'data' => $result,
        ]);
    }

    public function deliveryQuote(Request $request, SurpriseBox $box): JsonResponse
    {
        $validated = $request->validate([
            'lat' => ['required', 'numeric', 'between:-90,90'],
            'lng' => ['required', 'numeric', 'between:-180,180'],
        ]);

        $box->loadMissing('merchant');
        if (! $box->merchant) {
            abort(404);
        }

        $quote = Geo::deliveryQuote($box->merchant, (float) $validated['lat'], (float) $validated['lng']);

        return response()->json([
            'data' => $quote,
        ]);
    }

    /**
     * Hydrate boxes and merchants with actual sold counts and review ratings from orders/claims.
     *
     * @param  Collection<int, SurpriseBox>  $boxes
     */
    private function attachLiveMetrics(Collection $boxes, ?Merchant $explicitMerchant = null): void
    {
        $boxIds = $boxes->pluck('id')->filter()->unique()->values()->all();

        $merchantMap = [];
        if ($explicitMerchant !== null) {
            $merchantMap[$explicitMerchant->id] = $explicitMerchant;
        }
        foreach ($boxes as $box) {
            if ($box->relationLoaded('merchant') && $box->merchant) {
                $merchantMap[$box->merchant->id] = $box->merchant;
            }
        }
        $merchantIds = array_keys($merchantMap);

        $soldByBox = $boxIds === []
            ? collect()
            : Order::query()
                ->whereIn('box_id', $boxIds)
                ->where('payment_status', 'paid')
                ->selectRaw('box_id, COUNT(*) as sold_count')
                ->groupBy('box_id')
                ->pluck('sold_count', 'box_id');

        $ratingsByBox = $boxIds === []
            ? collect()
            : QualityClaim::query()
                ->join('orders', 'quality_claims.order_id', '=', 'orders.id')
                ->whereIn('orders.box_id', $boxIds)
                ->whereNotNull('quality_claims.rating')
                ->selectRaw('orders.box_id as box_id, COUNT(*) as rating_count, AVG(quality_claims.rating) as rating_avg')
                ->groupBy('orders.box_id')
                ->get()
                ->keyBy('box_id');

        $ratingsByMerchant = $merchantIds === []
            ? collect()
            : QualityClaim::query()
                ->join('orders', 'quality_claims.order_id', '=', 'orders.id')
                ->join('surprise_boxes', 'orders.box_id', '=', 'surprise_boxes.id')
                ->whereIn('surprise_boxes.merchant_id', $merchantIds)
                ->whereNotNull('quality_claims.rating')
                ->selectRaw('surprise_boxes.merchant_id as merchant_id, COUNT(*) as rating_count, AVG(quality_claims.rating) as rating_avg')
                ->groupBy('surprise_boxes.merchant_id')
                ->get()
                ->keyBy('merchant_id');

        foreach ($boxes as $box) {
            $boxRating = $ratingsByBox->get($box->id);
            $boxRatingCount = (int) ($boxRating?->rating_count ?? 0);

            $box->setAttribute('sold_count', (int) ($soldByBox->get($box->id) ?? 0));
            $box->setAttribute('rating_count', $boxRatingCount);
            $box->setAttribute(
                'rating_avg',
                $boxRatingCount > 0 ? round((float) $boxRating->rating_avg, 2) : null,
            );
        }

        foreach ($merchantMap as $merchantId => $merchant) {
            $merchantRating = $ratingsByMerchant->get($merchantId);
            $merchantRatingCount = (int) ($merchantRating?->rating_count ?? 0);

            $merchant->setAttribute('rating_count', $merchantRatingCount);
            $merchant->setAttribute(
                'reputation_score',
                $merchantRatingCount > 0 ? round((float) $merchantRating->rating_avg, 2) : 0.0,
            );
        }
    }

    /**
     * @return array<int, int>
     */
    private function bookmarkedMerchantIds(Request $request): array
    {
        $user = $request->user('sanctum');
        if (! $user) {
            return [];
        }

        return Bookmark::where('user_id', $user->id)
            ->pluck('merchant_id')
            ->map(fn ($id) => (int) $id)
            ->all();
    }
}
