<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use App\Models\FeedbackReport;
use App\Models\Merchant;
use App\Models\Order;
use App\Models\QualityClaim;
use App\Models\SurpriseBox;
use App\Models\User;
use App\Services\BoxSampleVerificationService;
use App\Services\OrderCheckoutService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PortalController extends Controller
{
    public function dashboard(Request $request): Response
    {
        $user = $request->user();
        $isAdmin = $this->isAdmin($user);

        $merchantScopeQuery = Merchant::query();
        if (! $isAdmin) {
            $merchantScopeQuery->where('user_id', $user->id);
        }

        $scopedMerchantIds = (clone $merchantScopeQuery)->pluck('id');

        $primaryMerchant = (clone $merchantScopeQuery)
            ->with(['surpriseBoxes' => fn ($query) => $query->orderByDesc('is_active')->orderBy('title')])
            ->orderByDesc('is_active')
            ->orderBy('id')
            ->first();

        $orderBaseQuery = Order::query();
        if (! $isAdmin) {
            $orderBaseQuery->whereHas(
                'surpriseBox',
                fn ($query) => $query->whereIn('merchant_id', $scopedMerchantIds),
            );
        }

        $recentOrders = (clone $orderBaseQuery)
            ->with(['buyer:id,name,phone', 'surpriseBox:id,merchant_id,title'])
            ->latest()
            ->limit(8)
            ->get()
            ->map(fn (Order $order) => [
                'id' => $order->id,
                'qr_token' => $order->qr_token,
                'payment_status' => $order->payment_status,
                'order_status' => $order->order_status,
                'total_paid' => (float) $order->total_paid,
                'fulfillment_type' => $order->fulfillment_type ?? 'pickup',
                'delivery_status' => $order->delivery_status,
                'picked_up_at' => $order->picked_up_at?->toIso8601String(),
                'created_at' => $order->created_at?->toIso8601String(),
                'buyer_name' => $order->buyer?->name ?? 'Pembeli',
                'box_title' => $order->surpriseBox?->title ?? 'Surprise Box',
            ]);

        $activeDeliveries = (clone $orderBaseQuery)
            ->with(['surpriseBox.merchant', 'driver:id,name,phone'])
            ->where('fulfillment_type', 'delivery')
            ->where('payment_status', 'paid')
            ->whereIn('delivery_status', ['waiting_driver', 'assigned', 'picking_up', 'on_the_way'])
            ->latest()
            ->limit(10)
            ->get()
            ->filter(fn (Order $order) => $order->surpriseBox?->merchant !== null)
            ->values()
            ->map(fn (Order $order) => [
                'id' => $order->id,
                'qr_token' => $order->qr_token,
                'store_name' => $order->surpriseBox->merchant->store_name,
                'merchant_lat' => (float) $order->surpriseBox->merchant->latitude,
                'merchant_lng' => (float) $order->surpriseBox->merchant->longitude,
                'buyer_lat' => $order->delivery_latitude !== null ? (float) $order->delivery_latitude : null,
                'buyer_lng' => $order->delivery_longitude !== null ? (float) $order->delivery_longitude : null,
                'driver_lat' => $order->driver_latitude !== null ? (float) $order->driver_latitude : null,
                'driver_lng' => $order->driver_longitude !== null ? (float) $order->driver_longitude : null,
                'delivery_status' => $order->delivery_status,
                'food_condition_note' => $order->food_condition_note,
            ]);

        $activeBoxes = SurpriseBox::query()
            ->where('is_active', true)
            ->where('stock_available', '>', 0);
        if (! $isAdmin) {
            $activeBoxes->whereIn('merchant_id', $scopedMerchantIds);
        }

        $pickedUpMerchantOrders = (clone $orderBaseQuery)->where('order_status', 'picked_up')->count();

        $tz = 'Asia/Jakarta';
        $todayLocal = now($tz)->startOfDay();
        $startLocal = $todayLocal->copy()->subDays(6);

        $paidWindowOrders = (clone $orderBaseQuery)
            ->where('payment_status', 'paid')
            ->where('created_at', '>=', $startLocal->copy()->utc())
            ->get(['id', 'total_paid', 'created_at']);

        $revenueByDate = [];
        $ordersByDate = [];
        foreach ($paidWindowOrders as $paidOrder) {
            if (! $paidOrder->created_at) {
                continue;
            }
            $dateKey = $paidOrder->created_at->copy()->timezone($tz)->format('Y-m-d');
            $revenueByDate[$dateKey] = ($revenueByDate[$dateKey] ?? 0.0) + (float) $paidOrder->total_paid;
            $ordersByDate[$dateKey] = ($ordersByDate[$dateKey] ?? 0) + 1;
        }

        $monthShort = [
            1 => 'Jan', 2 => 'Feb', 3 => 'Mar', 4 => 'Apr', 5 => 'Mei', 6 => 'Jun',
            7 => 'Jul', 8 => 'Agu', 9 => 'Sep', 10 => 'Okt', 11 => 'Nov', 12 => 'Des',
        ];
        $revenueChart = [];
        for ($offset = 0; $offset < 7; $offset++) {
            $day = $startLocal->copy()->addDays($offset);
            $dateKey = $day->format('Y-m-d');
            $dayLabel = SurpriseBox::ORDER_DAY_LABELS[(int) $day->dayOfWeekIso] ?? $day->format('D');
            $shortDate = $day->format('d') . ' ' . ($monthShort[(int) $day->month] ?? $day->format('M'));
            $revenueChart[] = [
                'date' => $dateKey,
                'day_label' => $dayLabel,
                'short_date' => $shortDate,
                'revenue' => round((float) ($revenueByDate[$dateKey] ?? 0.0), 2),
                'orders_count' => (int) ($ordersByDate[$dateKey] ?? 0),
            ];
        }

        $topProductsQuery = SurpriseBox::query();
        if (! $isAdmin) {
            $topProductsQuery->whereIn('merchant_id', $scopedMerchantIds);
        }
        $topProducts = $topProductsQuery
            ->withCount([
                'orders as sold_count' => fn ($query) => $query->where('payment_status', 'paid'),
            ])
            ->withSum(
                ['orders as total_revenue' => fn ($query) => $query->where('payment_status', 'paid')],
                'total_paid',
            )
            ->orderByDesc('sold_count')
            ->orderByDesc('total_revenue')
            ->orderBy('id')
            ->limit(5)
            ->get()
            ->map(fn (SurpriseBox $box) => [
                'id' => $box->id,
                'title' => $box->title,
                'sold_count' => (int) ($box->sold_count ?? 0),
                'revenue' => (float) ($box->total_revenue ?? 0),
                'discount_price' => (float) $box->discount_price,
                'stock_available' => (int) $box->stock_available,
                'is_active' => (bool) $box->is_active,
            ])
            ->values();

        return Inertia::render('Dashboard', [
            'stats' => [
                'merchantsCount' => (clone $merchantScopeQuery)->where('is_active', true)->count(),
                'activeBoxesCount' => (clone $activeBoxes)->count(),
                'totalStockAvailable' => (int) (clone $activeBoxes)->sum('stock_available'),
                'ordersCount' => (clone $orderBaseQuery)->count(),
                'pendingPickupCount' => (clone $orderBaseQuery)
                    ->where('payment_status', 'paid')
                    ->where('order_status', 'paid')
                    ->count(),
                'totalCo2SavedKg' => $isAdmin
                    ? (float) User::sum('total_co2_saved')
                    : round($pickedUpMerchantOrders * 1.25, 2),
                'totalRevenue' => (float) (clone $orderBaseQuery)
                    ->where('payment_status', 'paid')
                    ->sum('total_paid'),
            ],
            'merchant' => $primaryMerchant ? [
                'id' => $primaryMerchant->id,
                'store_name' => $primaryMerchant->store_name,
                'address' => $primaryMerchant->address,
                'latitude' => (float) $primaryMerchant->latitude,
                'longitude' => (float) $primaryMerchant->longitude,
                'halal_status' => $primaryMerchant->halal_status,
                'halal_cert_number' => $primaryMerchant->halal_cert_number,
                'pickup_start_time' => $primaryMerchant->pickup_start_time,
                'pickup_end_time' => $primaryMerchant->pickup_end_time,
                'is_active' => $primaryMerchant->is_active,
                'boxes' => $primaryMerchant->surpriseBoxes->map(fn (SurpriseBox $box) => [
                    'id' => $box->id,
                    'title' => $box->title,
                    'original_price' => (float) $box->original_price,
                    'discount_price' => (float) $box->discount_price,
                    'stock_available' => $box->stock_available,
                    'is_active' => $box->is_active,
                    'best_before' => $box->best_before?->toIso8601String(),
                ]),
            ] : null,
            'recentOrders' => $recentOrders,
            'activeDeliveries' => $activeDeliveries,
            'revenueChart' => $revenueChart,
            'topProducts' => $topProducts,
        ]);
    }

    public function toggleMerchantActive(Request $request, Merchant $merchant): RedirectResponse
    {
        $this->authorizeMerchantAccess($request->user(), $merchant);

        $merchant->update(['is_active' => ! $merchant->is_active]);

        $statusLabel = $merchant->is_active ? 'diaktifkan (toko buka)' : 'dinonaktifkan (toko tutup sementara)';

        return back()->with('success', "Outlet {$merchant->store_name} berhasil {$statusLabel}.");
    }

    public function verifyPickup(Request $request, OrderCheckoutService $checkout): RedirectResponse
    {
        $validated = $request->validate([
            'qr_token' => ['required', 'string', 'max:100'],
        ], [
            'qr_token.required' => 'Masukkan kode QR atau token pesanan terlebih dahulu.',
        ]);

        $token = trim($validated['qr_token']);

        $order = Order::query()
            ->with('surpriseBox.merchant')
            ->whereRaw('LOWER(qr_token) = ?', [mb_strtolower($token)])
            ->first();

        if (! $order) {
            return back()->withErrors([
                'qr_token' => "Token pesanan '{$token}' tidak ditemukan.",
            ]);
        }

        if (! $this->isAdmin($request->user())) {
            $ownerId = $order->surpriseBox?->merchant?->user_id;
            if ((int) $ownerId !== (int) $request->user()->id) {
                abort(403, 'Pesanan ini bukan milik outlet Anda.');
            }
        }

        $completed = $checkout->completePickup($order);

        $boxTitle = $completed->surpriseBox?->title ?? 'Surprise Box';
        $buyerName = $completed->buyer?->name ?? 'Pembeli';

        return back()->with('success', "Pesanan {$completed->qr_token} ({$boxTitle}) terverifikasi dan diserahkan ke {$buyerName}.");
    }

    public function stockIndex(Request $request): Response
    {
        $user = $request->user();
        $isAdmin = $this->isAdmin($user);

        $boxesQuery = SurpriseBox::query()
            ->with('merchant:id,user_id,store_name,pickup_start_time,pickup_end_time')
            ->orderByDesc('is_active')
            ->orderByDesc('id');

        $merchantsQuery = Merchant::query()->orderBy('store_name');

        if (! $isAdmin) {
            $merchantIds = Merchant::query()->where('user_id', $user->id)->pluck('id');
            $boxesQuery->whereIn('merchant_id', $merchantIds);
            $merchantsQuery->where('user_id', $user->id);
        }

        $boxes = $boxesQuery->get()
            ->map(fn (SurpriseBox $box) => [
                'id' => $box->id,
                'merchant_id' => $box->merchant_id,
                'merchant_name' => $box->merchant?->store_name ?? 'Mitra',
                'pickup_window' => $box->merchant
                    ? substr((string) $box->merchant->pickup_start_time, 0, 5).' - '.substr((string) $box->merchant->pickup_end_time, 0, 5).' WIB'
                    : null,
                'title' => $box->title,
                'description' => $box->description,
                'sample_photo_url' => $box->sample_photo_url,
                'edibility_status' => $box->edibility_status ?? 'edible',
                'quality_score' => $box->quality_score,
                'ai_price_min' => $box->ai_price_min !== null ? (float) $box->ai_price_min : null,
                'ai_price_max' => $box->ai_price_max !== null ? (float) $box->ai_price_max : null,
                'ai_summary' => is_array($box->ai_analysis_json) ? ($box->ai_analysis_json['summary'] ?? null) : null,
                'original_price' => (float) $box->original_price,
                'discount_price' => (float) $box->discount_price,
                'stock_available' => $box->stock_available,
                'packed_at' => $box->packed_at?->toIso8601String(),
                'best_before' => $box->best_before?->toIso8601String(),
                'produced_at' => $box->produced_at?->toIso8601String(),
                'order_start_time' => $box->orderStartHm(),
                'order_end_time' => $box->orderEndHm(),
                'order_days' => $box->normalizedOrderDays(),
                'has_order_schedule' => $box->hasOrderSchedule(),
                'is_order_open_now' => $box->isAcceptingOrdersAt(),
                'order_schedule_label' => $box->orderScheduleLabel(),
                'storage_condition' => $box->storage_condition,
                'storage_condition_label' => $box->storageConditionLabel(),
                'storage_detail' => $box->storage_detail,
                'is_active' => $box->is_active,
            ]);

        $merchants = $merchantsQuery->get(['id', 'store_name']);

        return Inertia::render('StockManagement', [
            'boxes' => $boxes,
            'merchants' => $merchants,
            'storageConditions' => SurpriseBox::STORAGE_CONDITION_LABELS,
            'orderDayOptions' => SurpriseBox::ORDER_DAY_LABELS,
        ]);
    }

    public function analyzeBoxSample(Request $request, BoxSampleVerificationService $verifier): JsonResponse
    {
        $validated = $request->validate(array_merge([
            'merchant_id' => ['required', 'integer', 'exists:merchants,id'],
            'photo' => ['required', 'image', 'max:5120'],
            'original_price' => ['required', 'numeric', 'min:1000', 'max:10000000'],
            'title' => ['nullable', 'string', 'max:100'],
        ], BoxSampleVerificationService::freshnessValidationRules(true)), [
            'photo.required' => 'Foto sampel makanan wajib diunggah.',
            'photo.image' => 'File sampel harus berupa gambar (JPG, PNG, atau WebP).',
            'photo.max' => 'Ukuran foto sampel maksimal 5 MB.',
            'photo.uploaded' => 'Foto gagal diunggah ke server. Perkecil ukuran foto atau periksa koneksi internet Anda.',
            'produced_at.required' => 'Tanggal dan jam pembuatan makanan wajib diisi sebelum analisis AI.',
            'produced_at.before_or_equal' => 'Tanggal pembuatan makanan tidak boleh melebihi waktu saat ini.',
            'storage_condition.required' => 'Kondisi tempat penyimpanan makanan wajib dipilih.',
        ]);

        $merchant = Merchant::findOrFail($validated['merchant_id']);
        $this->authorizeMerchantAccess($request->user(), $merchant);

        $analysis = $verifier->analyzeSample(
            $request->file('photo'),
            (float) $validated['original_price'],
            $validated['title'] ?? null,
            $validated['produced_at'],
            $validated['storage_condition'],
            $validated['storage_detail'] ?? null,
        );

        return response()->json([
            'data' => $analysis,
        ]);
    }

    public function storeBox(Request $request): RedirectResponse
    {
        $validated = $request->validate(array_merge([
            'merchant_id' => ['required', 'integer', 'exists:merchants,id'],
            'title' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:500'],
            'sample_photo_url' => ['nullable', 'string', 'max:500'],
            'edibility_status' => ['nullable', 'in:edible,inedible_compost_feed'],
            'quality_score' => ['nullable', 'integer', 'between:0,100'],
            'ai_price_min' => ['nullable', 'numeric', 'min:500'],
            'ai_price_max' => ['nullable', 'numeric', 'min:500'],
            'ai_summary' => ['nullable', 'string', 'max:600'],
            'original_price' => ['required', 'numeric', 'min:1000'],
            'discount_price' => ['required', 'numeric', 'min:500', 'lte:original_price'],
            'stock_available' => ['required', 'integer', 'min:0', 'max:500'],
            'is_active' => ['sometimes', 'boolean'],
        ], BoxSampleVerificationService::freshnessValidationRules(false)), [
            'discount_price.lte' => 'Harga diskon tidak boleh lebih besar dari harga normal.',
        ]);

        $aiMin = isset($validated['ai_price_min']) ? (float) $validated['ai_price_min'] : null;
        $aiMax = isset($validated['ai_price_max']) ? (float) $validated['ai_price_max'] : null;
        $discountPrice = (float) $validated['discount_price'];

        if ($aiMin !== null && $aiMax !== null && ($discountPrice < $aiMin || $discountPrice > $aiMax)) {
            return back()->withErrors([
                'discount_price' => 'Harga jual harus berada dalam rentang wajar rekomendasi AI.',
            ])->withInput();
        }

        $sampleUrl = isset($validated['sample_photo_url']) && str_starts_with($validated['sample_photo_url'], '/storage/')
            ? $validated['sample_photo_url']
            : null;

        $merchant = Merchant::findOrFail($validated['merchant_id']);
        $this->authorizeMerchantAccess($request->user(), $merchant);

        $edibilityStatus = $validated['edibility_status'] ?? 'edible';
        $aiAnalysisJson = null;
        if (isset($validated['quality_score']) || isset($validated['ai_summary'])) {
            $aiAnalysisJson = [
                'quality_score' => $validated['quality_score'] ?? null,
                'edibility_status' => $edibilityStatus,
                'suggested_price_min' => $aiMin,
                'suggested_price_max' => $aiMax,
                'produced_at' => $validated['produced_at'] ?? null,
                'storage_condition' => $validated['storage_condition'] ?? null,
                'summary' => $validated['ai_summary'] ?? null,
            ];
        }

        $schedule = $this->validateOrderSchedule($request);

        $box = SurpriseBox::create([
            'merchant_id' => $validated['merchant_id'],
            'title' => trim($validated['title']),
            'description' => isset($validated['description']) ? trim($validated['description']) : null,
            'sample_photo_url' => $sampleUrl,
            'edibility_status' => $edibilityStatus,
            'quality_score' => $validated['quality_score'] ?? null,
            'ai_price_min' => $aiMin,
            'ai_price_max' => $aiMax,
            'ai_analysis_json' => $aiAnalysisJson,
            'original_price' => $validated['original_price'],
            'discount_price' => $validated['discount_price'],
            'stock_available' => $validated['stock_available'],
            'packed_at' => now(),
            'best_before' => now()->addHours(12),
            'order_start_time' => $schedule['order_start_time'],
            'order_end_time' => $schedule['order_end_time'],
            'order_days' => $schedule['order_days'],
            'produced_at' => $validated['produced_at'] ?? null,
            'storage_condition' => $validated['storage_condition'] ?? null,
            'storage_detail' => isset($validated['storage_detail']) && trim($validated['storage_detail']) !== ''
                ? trim($validated['storage_detail'])
                : null,
            'is_active' => $validated['is_active'] ?? true,
        ]);

        return back()->with('success', "Paket '{$box->title}' berhasil ditambahkan dengan stok {$box->stock_available}.");
    }

    public function updateBox(Request $request, SurpriseBox $box): RedirectResponse
    {
        $box->loadMissing('merchant');
        if (! $box->merchant) {
            abort(404);
        }
        $this->authorizeMerchantAccess($request->user(), $box->merchant);

        if ($request->has('stock_delta')) {
            $validated = $request->validate([
                'stock_delta' => ['required', 'integer', 'between:-100,100'],
            ]);
            $nextStock = max(0, $box->stock_available + (int) $validated['stock_delta']);
            $box->update(['stock_available' => $nextStock]);

            return back()->with('success', "Stok '{$box->title}' diperbarui menjadi {$nextStock} paket.");
        }

        if ($request->has('toggle_active')) {
            $box->update(['is_active' => ! $box->is_active]);
            $label = $box->is_active ? 'diaktifkan' : 'dinonaktifkan';

            return back()->with('success', "Paket '{$box->title}' berhasil {$label}.");
        }

        if ($request->boolean('schedule_only')) {
            $schedule = $this->validateOrderSchedule($request);
            $box->update($schedule);

            return back()->with('success', "Jadwal penerimaan pesanan '{$box->title}' berhasil diperbarui.");
        }

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:500'],
            'original_price' => ['required', 'numeric', 'min:1000'],
            'discount_price' => ['required', 'numeric', 'min:500', 'lte:original_price'],
            'stock_available' => ['required', 'integer', 'min:0', 'max:500'],
            'is_active' => ['required', 'boolean'],
        ], [
            'discount_price.lte' => 'Harga diskon tidak boleh lebih besar dari harga normal.',
        ]);

        $updatePayload = [
            'title' => trim($validated['title']),
            'description' => isset($validated['description']) ? trim($validated['description']) : null,
            'original_price' => $validated['original_price'],
            'discount_price' => $validated['discount_price'],
            'stock_available' => $validated['stock_available'],
            'is_active' => $validated['is_active'],
        ];

        if ($request->hasAny(['order_start_time', 'order_end_time', 'order_days'])) {
            $updatePayload = array_merge($updatePayload, $this->validateOrderSchedule($request));
        }

        $box->update($updatePayload);

        return back()->with('success', "Detail & jadwal paket '{$box->title}' berhasil disimpan.");
    }

    /**
     * @return array{order_start_time: ?string, order_end_time: ?string, order_days: list<int>|null}
     */
    private function validateOrderSchedule(Request $request): array
    {
        $validated = $request->validate([
            'order_start_time' => ['nullable', 'date_format:H:i'],
            'order_end_time' => ['nullable', 'date_format:H:i'],
            'order_days' => ['nullable', 'array'],
            'order_days.*' => ['integer', 'between:1,7'],
        ], [
            'order_start_time.date_format' => 'Format jam mulai pesan harus JJ:MM.',
            'order_end_time.date_format' => 'Format jam tutup pesan harus JJ:MM.',
        ]);

        $rawDays = $validated['order_days'] ?? [];
        $normalizedDays = array_values(array_unique(array_filter(
            array_map(static fn (mixed $day): int => (int) $day, is_array($rawDays) ? $rawDays : []),
            static fn (int $day): bool => $day >= 1 && $day <= 7,
        )));
        sort($normalizedDays);

        if ($normalizedDays === [] || count($normalizedDays) === 7) {
            $normalizedDays = null;
        }

        $startTime = isset($validated['order_start_time']) && trim((string) $validated['order_start_time']) !== ''
            ? trim((string) $validated['order_start_time'])
            : null;
        $endTime = isset($validated['order_end_time']) && trim((string) $validated['order_end_time']) !== ''
            ? trim((string) $validated['order_end_time'])
            : null;

        return [
            'order_start_time' => $startTime,
            'order_end_time' => $endTime,
            'order_days' => $normalizedDays,
        ];
    }

    public function destroyBox(Request $request, SurpriseBox $box): RedirectResponse
    {
        $box->loadMissing('merchant');
        if (! $box->merchant) {
            abort(404);
        }
        $this->authorizeMerchantAccess($request->user(), $box->merchant);

        $title = $box->title;
        $box->delete();

        return back()->with('success', "Paket '{$title}' berhasil dihapus.");
    }

    public function merchantsIndex(): Response
    {
        $merchants = Merchant::query()
            ->with('owner:id,name,email,phone')
            ->withCount('surpriseBoxes')
            ->orderByDesc('is_active')
            ->orderBy('store_name')
            ->get()
            ->map(fn (Merchant $merchant) => [
                'id' => $merchant->id,
                'store_name' => $merchant->store_name,
                'address' => $merchant->address,
                'halal_status' => $merchant->halal_status,
                'halal_cert_number' => $merchant->halal_cert_number,
                'halal_cert_document_url' => $merchant->halal_cert_document_path,
                'whatsapp_number' => $merchant->whatsapp_number,
                'pickup_start_time' => $merchant->pickup_start_time,
                'pickup_end_time' => $merchant->pickup_end_time,
                'reputation_score' => (float) $merchant->reputation_score,
                'is_active' => $merchant->is_active,
                'surprise_boxes_count' => $merchant->surprise_boxes_count,
                'owner_name' => $merchant->owner?->name ?? 'Pemilik',
                'owner_email' => $merchant->owner?->email,
            ]);

        $recentUsers = User::query()
            ->whereIn('role', ['buyer', 'driver', 'merchant'])
            ->latest('id')
            ->limit(20)
            ->get(['id', 'name', 'email', 'phone', 'role', 'created_at'])
            ->map(fn (User $account) => [
                'id' => $account->id,
                'name' => $account->name,
                'email' => $account->email,
                'phone' => $account->phone,
                'role' => $account->role,
                'created_at' => $account->created_at?->toIso8601String(),
            ]);

        return Inertia::render('MerchantVerification', [
            'merchants' => $merchants,
            'registeredAccounts' => [
                'buyers_count' => User::where('role', 'buyer')->count(),
                'drivers_count' => User::where('role', 'driver')->count(),
                'merchants_count' => Merchant::count(),
                'accounts' => $recentUsers,
            ],
        ]);
    }

    public function updateMerchantHalal(Request $request, Merchant $merchant): RedirectResponse
    {
        $validated = $request->validate([
            'halal_status' => ['required', 'in:verified_mui,self_declare,non_halal'],
            'halal_cert_number' => ['nullable', 'string', 'max:50', 'required_if:halal_status,verified_mui'],
            'halal_cert_document' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:5120'],
            'is_active' => ['required', 'boolean'],
        ], [
            'halal_cert_number.required_if' => 'Nomor sertifikat halal wajib diisi untuk status Verified Halal MUI/BPJPH.',
        ]);

        $documentPath = $merchant->halal_cert_document_path;
        $oldDocumentPath = $merchant->halal_cert_document_path;
        $uploadedPath = null;

        if ($request->hasFile('halal_cert_document')) {
            $stored = $request->file('halal_cert_document')->store('halal-certs', 'public');
            if ($stored !== false) {
                $uploadedPath = $stored;
                $documentPath = '/storage/'.$stored;
            }
        }

        $merchant->update([
            'halal_status' => $validated['halal_status'],
            'halal_cert_number' => isset($validated['halal_cert_number']) && trim($validated['halal_cert_number']) !== ''
                ? trim($validated['halal_cert_number'])
                : null,
            'halal_cert_document_path' => $documentPath,
            'is_active' => $validated['is_active'],
        ]);

        if ($uploadedPath !== null && is_string($oldDocumentPath) && str_starts_with($oldDocumentPath, '/storage/')) {
            Storage::disk('public')->delete(Str::after($oldDocumentPath, '/storage/'));
        }

        return back()->with('success', "Status kemitraan & halal '{$merchant->store_name}' berhasil diperbarui.");
    }

    public function analyticsIndex(): Response
    {
        $claims = QualityClaim::query()
            ->with(['order.buyer:id,name', 'order.surpriseBox.merchant:id,store_name'])
            ->latest()
            ->get()
            ->map(fn (QualityClaim $claim) => [
                'id' => $claim->id,
                'order_id' => $claim->order_id,
                'qr_token' => $claim->order?->qr_token ?? '-',
                'rating' => $claim->rating !== null ? (int) $claim->rating : null,
                'buyer_notes' => $claim->buyer_notes,
                'refund_requested' => (bool) $claim->refund_requested,
                'buyer_name' => $claim->order?->buyer?->name ?? 'Pembeli',
                'store_name' => $claim->order?->surpriseBox?->merchant?->store_name ?? 'Mitra',
                'box_title' => $claim->order?->surpriseBox?->title ?? 'Surprise Box',
                'photo_url' => $claim->photo_url,
                'ai_verdict_json' => $claim->ai_verdict_json,
                'claim_status' => $claim->claim_status,
                'created_at' => $claim->created_at?->toIso8601String(),
            ]);

        $interactions = Order::query()
            ->with([
                'buyer:id,name',
                'driver:id,name',
                'surpriseBox:id,merchant_id,title',
                'surpriseBox.merchant:id,store_name',
            ])
            ->latest('id')
            ->limit(25)
            ->get()
            ->map(fn (Order $order) => [
                'id' => $order->id,
                'qr_token' => $order->qr_token,
                'buyer_name' => $order->buyer?->name ?? 'Pembeli',
                'driver_name' => $order->driver?->name,
                'store_name' => $order->surpriseBox?->merchant?->store_name ?? 'Mitra',
                'box_title' => $order->surpriseBox?->title ?? 'Surprise Box',
                'fulfillment_type' => $order->fulfillment_type ?? 'pickup',
                'lifecycle_status' => $order->lifecycleStatus(),
                'total_paid' => (float) $order->total_paid,
                'created_at' => $order->created_at?->toIso8601String(),
            ]);

        return Inertia::render('AnalyticsAndClaims', [
            'metrics' => [
                'totalMerchants' => Merchant::count(),
                'activeMerchants' => Merchant::where('is_active', true)->count(),
                'totalBoxes' => SurpriseBox::count(),
                'totalStockAvailable' => (int) SurpriseBox::where('is_active', true)->sum('stock_available'),
                'totalOrders' => Order::count(),
                'pickedUpOrders' => Order::where('order_status', 'picked_up')->count(),
                'totalBuyers' => User::where('role', 'buyer')->count(),
                'totalDrivers' => User::where('role', 'driver')->count(),
                'totalRevenue' => (float) Order::where('payment_status', 'paid')->sum('total_paid'),
                'totalCo2SavedKg' => (float) User::sum('total_co2_saved'),
                'totalMoneySaved' => (float) User::sum('total_money_saved'),
            ],
            'halalBreakdown' => [
                'verified_mui' => Merchant::where('halal_status', 'verified_mui')->count(),
                'self_declare' => Merchant::where('halal_status', 'self_declare')->count(),
                'non_halal' => Merchant::where('halal_status', 'non_halal')->count(),
            ],
            'claims' => $claims,
            'interactions' => $interactions,
        ]);
    }

    public function adminFeedbackIndex(): Response
    {
        $reports = FeedbackReport::query()
            ->with([
                'reporter:id,name,email,phone,role',
                'order:id,qr_token',
            ])
            ->latest('id')
            ->limit(100)
            ->get()
            ->map(fn (FeedbackReport $report) => [
                'id' => $report->id,
                'reporter_name' => $report->reporter?->name ?? 'Pengguna',
                'reporter_email' => $report->reporter?->email,
                'reporter_phone' => $report->reporter?->phone,
                'reporter_role' => $report->reporter_role,
                'category' => $report->category,
                'subject' => $report->subject,
                'message' => $report->message,
                'order_id' => $report->order_id,
                'order_qr_token' => $report->order?->qr_token,
                'status' => $report->status,
                'admin_note' => $report->admin_note,
                'resolved_at' => $report->resolved_at?->toIso8601String(),
                'created_at' => $report->created_at?->toIso8601String(),
            ]);

        return Inertia::render('AdminFeedback', [
            'reports' => $reports,
        ]);
    }

    public function updateFeedbackReport(Request $request, FeedbackReport $report): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['required', Rule::in(FeedbackReport::VALID_STATUSES)],
            'admin_note' => ['nullable', 'string', 'max:1000'],
        ]);

        /** @var User $admin */
        $admin = $request->user();
        $isTerminal = in_array($validated['status'], ['resolved', 'dismissed'], true);

        $report->update([
            'status' => $validated['status'],
            'admin_note' => isset($validated['admin_note']) && trim($validated['admin_note']) !== ''
                ? trim($validated['admin_note'])
                : null,
            'resolved_by' => $isTerminal ? $admin->id : null,
            'resolved_at' => $isTerminal ? now() : null,
        ]);

        return back()->with('success', "Laporan #{$report->id} berhasil diperbarui.");
    }

    public function merchantFeedbackIndex(Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();

        $reports = FeedbackReport::query()
            ->where('user_id', $user->id)
            ->latest('id')
            ->limit(30)
            ->get()
            ->map(fn (FeedbackReport $report) => [
                'id' => $report->id,
                'reporter_role' => $report->reporter_role,
                'category' => $report->category,
                'subject' => $report->subject,
                'message' => $report->message,
                'status' => $report->status,
                'admin_note' => $report->admin_note,
                'resolved_at' => $report->resolved_at?->toIso8601String(),
                'created_at' => $report->created_at?->toIso8601String(),
            ]);

        return Inertia::render('MerchantFeedback', [
            'reports' => $reports,
        ]);
    }

    public function storeMerchantFeedback(Request $request): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'category' => ['required', Rule::in(FeedbackReport::VALID_CATEGORIES)],
            'subject' => ['required', 'string', 'min:4', 'max:140'],
            'message' => ['required', 'string', 'min:10', 'max:2000'],
        ]);

        FeedbackReport::create([
            'user_id' => $user->id,
            'reporter_role' => 'merchant',
            'category' => $validated['category'],
            'subject' => trim($validated['subject']),
            'message' => trim($validated['message']),
            'status' => 'open',
        ]);

        return back()->with('success', 'Laporan & masukan Anda telah dikirim ke tim Admin SisaRasa.');
    }

    public function updateClaim(Request $request, QualityClaim $claim): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();
        $claim->loadMissing('order.surpriseBox.merchant');
        $merchant = $claim->order?->surpriseBox?->merchant;

        if (! $merchant instanceof Merchant || (int) $merchant->user_id !== (int) $user->id) {
            abort(403, 'Hanya mitra pemilik outlet yang dapat memutuskan permintaan refund.');
        }

        if (! $claim->refund_requested) {
            return back()->withErrors([
                'claim_status' => 'Ulasan ini tidak menyertakan permintaan refund.',
            ]);
        }

        $validated = $request->validate([
            'claim_status' => ['required', 'in:approved,rejected'],
        ]);

        DB::transaction(function () use ($claim, $validated, $user): void {
            $claim->update([
                'claim_status' => $validated['claim_status'],
                'resolved_by' => $user->id,
                'resolved_at' => now(),
            ]);

            if ($validated['claim_status'] === 'approved' && $claim->order && $claim->order->order_status !== 'refunded') {
                $claim->order->update(['order_status' => 'refunded']);
            }
        });

        $label = $validated['claim_status'] === 'approved' ? 'disetujui (dana direfund)' : 'ditolak';

        return back()->with('success', "Permintaan refund #{$claim->id} berhasil {$label}.");
    }

    public function exportAnalytics(): StreamedResponse
    {
        $merchants = Merchant::query()
            ->withCount('surpriseBoxes')
            ->withSum('surpriseBoxes', 'stock_available')
            ->orderBy('store_name')
            ->get();

        return response()->streamDownload(function () use ($merchants): void {
            $handle = fopen('php://output', 'w');
            if ($handle === false) {
                return;
            }

            fputcsv($handle, [
                'ID Mitra',
                'Nama Outlet',
                'Alamat',
                'Status Halal',
                'Nomor Sertifikat Halal',
                'Outlet Aktif',
                'Jumlah Paket',
                'Total Stok Tersedia',
                'Skor Reputasi',
            ]);

            foreach ($merchants as $merchant) {
                fputcsv($handle, [
                    $merchant->id,
                    $merchant->store_name,
                    $merchant->address ?? '',
                    $merchant->halal_status,
                    $merchant->halal_cert_number ?? '',
                    $merchant->is_active ? 'Aktif' : 'Nonaktif',
                    $merchant->surprise_boxes_count,
                    (int) ($merchant->surprise_boxes_sum_stock_available ?? 0),
                    number_format((float) $merchant->reputation_score, 2, '.', ''),
                ]);
            }

            fclose($handle);
        }, 'sisarasa-rekap-mitra.csv', [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    public function ordersIndex(Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();
        $merchantIds = $this->isAdmin($user)
            ? Merchant::query()->pluck('id')
            : Merchant::query()->where('user_id', $user->id)->pluck('id');

        $orders = \App\Models\Order::query()
            ->with([
                'buyer:id,name,phone',
                'driver:id,name,phone',
                'surpriseBox:id,merchant_id,title,discount_price,edibility_status',
                'surpriseBox.merchant:id,store_name,latitude,longitude',
                'qualityClaim:id,order_id,rating,refund_requested,claim_status',
            ])
            ->whereHas('surpriseBox', fn ($query) => $query->whereIn('merchant_id', $merchantIds))
            ->latest('id')
            ->limit(60)
            ->get();

        $orderRows = $orders->map(function (\App\Models\Order $order): array {
            return [
                'id' => $order->id,
                'qr_token' => $order->qr_token,
                'fulfillment_type' => $order->fulfillment_type ?? 'pickup',
                'payment_status' => $order->payment_status,
                'order_status' => $order->order_status,
                'delivery_status' => $order->delivery_status,
                'lifecycle_status' => $order->lifecycleStatus(),
                'food_condition_status' => $order->food_condition_status,
                'food_condition_note' => $order->food_condition_note,
                'delivery_address' => $order->delivery_address,
                'total_paid' => (float) $order->total_paid,
                'delivery_fee' => (float) ($order->delivery_fee ?? 0),
                'buyer_name' => $order->buyer?->name ?? 'Konsumen',
                'driver_name' => $order->driver?->name,
                'box_title' => $order->surpriseBox?->title ?? 'Surprise Box',
                'store_name' => $order->surpriseBox?->merchant?->store_name ?? 'Outlet',
                'review_rating' => $order->qualityClaim?->rating,
                'refund_requested' => (bool) ($order->qualityClaim?->refund_requested ?? false),
                'claim_status' => $order->qualityClaim?->claim_status,
                'picked_up_at' => $order->picked_up_at?->toIso8601String(),
                'created_at' => $order->created_at?->toIso8601String(),
            ];
        })->values();

        $activeDeliveries = $orders
            ->filter(
                fn (\App\Models\Order $order): bool => $order->payment_status === 'paid'
                    && ! in_array($order->order_status, ['refunded', 'cancelled'], true)
                    && ($order->fulfillment_type ?? 'pickup') === 'delivery'
                    && ! in_array($order->delivery_status, ['delivered', 'cancelled'], true)
                    && $order->surpriseBox?->merchant !== null,
            )
            ->map(function (\App\Models\Order $order): array {
                $merchant = $order->surpriseBox->merchant;

                return [
                    'id' => $order->id,
                    'qr_token' => $order->qr_token,
                    'store_name' => $merchant->store_name,
                    'merchant_lat' => (float) $merchant->latitude,
                    'merchant_lng' => (float) $merchant->longitude,
                    'buyer_lat' => $order->delivery_latitude !== null ? (float) $order->delivery_latitude : null,
                    'buyer_lng' => $order->delivery_longitude !== null ? (float) $order->delivery_longitude : null,
                    'driver_lat' => $order->driver_latitude !== null ? (float) $order->driver_latitude : null,
                    'driver_lng' => $order->driver_longitude !== null ? (float) $order->driver_longitude : null,
                    'delivery_status' => $order->delivery_status,
                    'food_condition_note' => $order->food_condition_note,
                ];
            })
            ->values();

        $reviewsAndClaims = QualityClaim::query()
            ->with([
                'order.buyer:id,name',
                'order.surpriseBox:id,merchant_id,title,edibility_status',
                'order.surpriseBox.merchant:id,store_name',
            ])
            ->whereHas('order.surpriseBox', fn ($query) => $query->whereIn('merchant_id', $merchantIds))
            ->latest('id')
            ->limit(60)
            ->get()
            ->map(function (QualityClaim $claim): array {
                return [
                    'id' => $claim->id,
                    'order_id' => $claim->order_id,
                    'qr_token' => $claim->order?->qr_token ?? '-',
                    'rating' => $claim->rating !== null ? (int) $claim->rating : null,
                    'buyer_notes' => $claim->buyer_notes,
                    'refund_requested' => (bool) $claim->refund_requested,
                    'photo_url' => $claim->photo_url,
                    'ai_verdict_json' => $claim->ai_verdict_json,
                    'claim_status' => $claim->claim_status,
                    'order_status' => $claim->order?->order_status ?? 'paid',
                    'buyer_name' => $claim->order?->buyer?->name ?? 'Konsumen',
                    'box_title' => $claim->order?->surpriseBox?->title ?? 'Surprise Box',
                    'edibility_status' => $claim->order?->surpriseBox?->edibility_status ?? 'edible',
                    'store_name' => $claim->order?->surpriseBox?->merchant?->store_name ?? 'Outlet',
                    'created_at' => $claim->created_at?->toIso8601String(),
                ];
            })
            ->values();

        return Inertia::render('OrderConfirmation', [
            'orders' => $orderRows,
            'activeDeliveries' => $activeDeliveries,
            'claims' => $reviewsAndClaims,
            'summary' => [
                'total_orders' => $orders->count(),
                'ready_pickup' => $orders->filter(
                    fn (\App\Models\Order $o): bool => $o->payment_status === 'paid'
                        && ($o->fulfillment_type ?? 'pickup') === 'pickup'
                        && $o->order_status === 'paid',
                )->count(),
                'active_deliveries' => $activeDeliveries->count(),
                'completed' => $orders->filter(
                    fn (\App\Models\Order $o): bool => $o->lifecycleStatus() === 'diterima',
                )->count(),
                'pending_refunds' => $reviewsAndClaims->filter(
                    fn (array $c): bool => $c['refund_requested'] && $c['claim_status'] === 'pending',
                )->count(),
            ],
        ]);
    }

    private function isAdmin(User $user): bool
    {
        return $user->role === 'admin';
    }

    private function authorizeMerchantAccess(User $user, Merchant $merchant): void
    {
        if (! $this->isAdmin($user) && (int) $merchant->user_id !== (int) $user->id) {
            abort(403, 'Anda tidak memiliki akses ke data outlet ini.');
        }
    }
}
