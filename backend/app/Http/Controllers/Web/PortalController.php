<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use App\Models\Merchant;
use App\Models\Order;
use App\Models\QualityClaim;
use App\Models\SurpriseBox;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PortalController extends Controller
{
    public function dashboard(): Response
    {
        $primaryMerchant = Merchant::query()
            ->with(['surpriseBoxes' => fn ($query) => $query->orderByDesc('is_active')->orderBy('title')])
            ->orderByDesc('is_active')
            ->orderBy('id')
            ->first();

        $recentOrders = Order::query()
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
                'picked_up_at' => $order->picked_up_at?->toIso8601String(),
                'created_at' => $order->created_at?->toIso8601String(),
                'buyer_name' => $order->buyer?->name ?? 'Pembeli',
                'box_title' => $order->surpriseBox?->title ?? 'Surprise Box',
            ]);

        $activeBoxes = SurpriseBox::query()
            ->where('is_active', true)
            ->where('stock_available', '>', 0);

        return Inertia::render('Dashboard', [
            'stats' => [
                'merchantsCount' => Merchant::where('is_active', true)->count(),
                'activeBoxesCount' => (clone $activeBoxes)->count(),
                'totalStockAvailable' => (int) (clone $activeBoxes)->sum('stock_available'),
                'ordersCount' => Order::count(),
                'pendingPickupCount' => Order::where('payment_status', 'paid')
                    ->where('order_status', 'paid')
                    ->count(),
                'totalCo2SavedKg' => (float) User::sum('total_co2_saved'),
                'totalRevenue' => (float) Order::where('payment_status', 'paid')->sum('total_paid'),
            ],
            'merchant' => $primaryMerchant ? [
                'id' => $primaryMerchant->id,
                'store_name' => $primaryMerchant->store_name,
                'address' => $primaryMerchant->address,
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
        ]);
    }

    public function toggleMerchantActive(Merchant $merchant): RedirectResponse
    {
        $merchant->update(['is_active' => ! $merchant->is_active]);

        $statusLabel = $merchant->is_active ? 'diaktifkan (toko buka)' : 'dinonaktifkan (toko tutup sementara)';

        return back()->with('success', "Outlet {$merchant->store_name} berhasil {$statusLabel}.");
    }

    public function verifyPickup(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'qr_token' => ['required', 'string', 'max:100'],
        ], [
            'qr_token.required' => 'Masukkan kode QR atau token pesanan terlebih dahulu.',
        ]);

        $token = trim($validated['qr_token']);

        $order = Order::query()
            ->with(['buyer', 'surpriseBox'])
            ->whereRaw('LOWER(qr_token) = ?', [mb_strtolower($token)])
            ->first();

        if (! $order) {
            return back()->withErrors([
                'qr_token' => "Token pesanan '{$token}' tidak ditemukan.",
            ]);
        }

        if ($order->order_status === 'picked_up') {
            return back()->withErrors([
                'qr_token' => "Pesanan {$order->qr_token} sudah diambil sebelumnya.",
            ]);
        }

        if ($order->payment_status !== 'paid') {
            return back()->withErrors([
                'qr_token' => "Status pembayaran {$order->qr_token} masih '{$order->payment_status}' dan belum lunas.",
            ]);
        }

        DB::transaction(function () use ($order): void {
            $order->update([
                'order_status' => 'picked_up',
                'picked_up_at' => now(),
            ]);

            if ($order->buyer) {
                $moneySaved = max(0.0, (float) ($order->surpriseBox?->original_price ?? 0) - (float) $order->total_paid);
                $order->buyer->increment('points_balance', 25);
                $order->buyer->increment('total_co2_saved', 1.25);
                if ($moneySaved > 0) {
                    $order->buyer->increment('total_money_saved', $moneySaved);
                }
            }
        });

        $boxTitle = $order->surpriseBox?->title ?? 'Surprise Box';
        $buyerName = $order->buyer?->name ?? 'Pembeli';

        return back()->with('success', "Pesanan {$order->qr_token} ({$boxTitle}) terverifikasi dan diserahkan ke {$buyerName}.");
    }

    public function stockIndex(): Response
    {
        $boxes = SurpriseBox::query()
            ->with('merchant:id,store_name,pickup_start_time,pickup_end_time')
            ->orderByDesc('is_active')
            ->orderByDesc('id')
            ->get()
            ->map(fn (SurpriseBox $box) => [
                'id' => $box->id,
                'merchant_id' => $box->merchant_id,
                'merchant_name' => $box->merchant?->store_name ?? 'Mitra',
                'pickup_window' => $box->merchant
                    ? substr((string) $box->merchant->pickup_start_time, 0, 5).' - '.substr((string) $box->merchant->pickup_end_time, 0, 5).' WIB'
                    : null,
                'title' => $box->title,
                'description' => $box->description,
                'original_price' => (float) $box->original_price,
                'discount_price' => (float) $box->discount_price,
                'stock_available' => $box->stock_available,
                'packed_at' => $box->packed_at?->toIso8601String(),
                'best_before' => $box->best_before?->toIso8601String(),
                'is_active' => $box->is_active,
            ]);

        $merchants = Merchant::query()
            ->orderBy('store_name')
            ->get(['id', 'store_name']);

        return Inertia::render('StockManagement', [
            'boxes' => $boxes,
            'merchants' => $merchants,
        ]);
    }

    public function storeBox(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'merchant_id' => ['required', 'integer', 'exists:merchants,id'],
            'title' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:500'],
            'original_price' => ['required', 'numeric', 'min:1000'],
            'discount_price' => ['required', 'numeric', 'min:500', 'lte:original_price'],
            'stock_available' => ['required', 'integer', 'min:0', 'max:500'],
            'is_active' => ['sometimes', 'boolean'],
        ], [
            'discount_price.lte' => 'Harga diskon tidak boleh lebih besar dari harga normal.',
        ]);

        $box = SurpriseBox::create([
            'merchant_id' => $validated['merchant_id'],
            'title' => trim($validated['title']),
            'description' => isset($validated['description']) ? trim($validated['description']) : null,
            'original_price' => $validated['original_price'],
            'discount_price' => $validated['discount_price'],
            'stock_available' => $validated['stock_available'],
            'packed_at' => now(),
            'best_before' => now()->addHours(12),
            'is_active' => $validated['is_active'] ?? true,
        ]);

        return back()->with('success', "Paket '{$box->title}' berhasil ditambahkan dengan stok {$box->stock_available}.");
    }

    public function updateBox(Request $request, SurpriseBox $box): RedirectResponse
    {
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

        $box->update([
            'title' => trim($validated['title']),
            'description' => isset($validated['description']) ? trim($validated['description']) : null,
            'original_price' => $validated['original_price'],
            'discount_price' => $validated['discount_price'],
            'stock_available' => $validated['stock_available'],
            'is_active' => $validated['is_active'],
        ]);

        return back()->with('success', "Detail paket '{$box->title}' berhasil disimpan.");
    }

    public function destroyBox(SurpriseBox $box): RedirectResponse
    {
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
                'whatsapp_number' => $merchant->whatsapp_number,
                'pickup_start_time' => $merchant->pickup_start_time,
                'pickup_end_time' => $merchant->pickup_end_time,
                'reputation_score' => (float) $merchant->reputation_score,
                'is_active' => $merchant->is_active,
                'surprise_boxes_count' => $merchant->surprise_boxes_count,
                'owner_name' => $merchant->owner?->name ?? 'Pemilik',
                'owner_email' => $merchant->owner?->email,
            ]);

        return Inertia::render('MerchantVerification', [
            'merchants' => $merchants,
        ]);
    }

    public function updateMerchantHalal(Request $request, Merchant $merchant): RedirectResponse
    {
        $validated = $request->validate([
            'halal_status' => ['required', 'in:verified_mui,self_declare,non_halal'],
            'halal_cert_number' => ['nullable', 'string', 'max:50', 'required_if:halal_status,verified_mui'],
            'is_active' => ['required', 'boolean'],
        ], [
            'halal_cert_number.required_if' => 'Nomor sertifikat halal wajib diisi untuk status Verified Halal MUI/BPJPH.',
        ]);

        $merchant->update([
            'halal_status' => $validated['halal_status'],
            'halal_cert_number' => isset($validated['halal_cert_number']) && trim($validated['halal_cert_number']) !== ''
                ? trim($validated['halal_cert_number'])
                : null,
            'is_active' => $validated['is_active'],
        ]);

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
                'buyer_name' => $claim->order?->buyer?->name ?? 'Pembeli',
                'store_name' => $claim->order?->surpriseBox?->merchant?->store_name ?? 'Mitra',
                'box_title' => $claim->order?->surpriseBox?->title ?? 'Surprise Box',
                'photo_url' => $claim->photo_url,
                'ai_verdict_json' => $claim->ai_verdict_json,
                'claim_status' => $claim->claim_status,
                'created_at' => $claim->created_at?->toIso8601String(),
            ]);

        return Inertia::render('AnalyticsAndClaims', [
            'metrics' => [
                'totalMerchants' => Merchant::count(),
                'activeMerchants' => Merchant::where('is_active', true)->count(),
                'totalBoxes' => SurpriseBox::count(),
                'totalStockAvailable' => (int) SurpriseBox::where('is_active', true)->sum('stock_available'),
                'totalOrders' => Order::count(),
                'pickedUpOrders' => Order::where('order_status', 'picked_up')->count(),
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
        ]);
    }

    public function updateClaim(Request $request, QualityClaim $claim): RedirectResponse
    {
        $validated = $request->validate([
            'claim_status' => ['required', 'in:approved,rejected'],
        ]);

        DB::transaction(function () use ($claim, $validated): void {
            $claim->update(['claim_status' => $validated['claim_status']]);

            if ($validated['claim_status'] === 'approved' && $claim->order && $claim->order->order_status !== 'refunded') {
                $claim->order->update(['order_status' => 'refunded']);
            }
        });

        $label = $validated['claim_status'] === 'approved' ? 'disetujui (dana direfund)' : 'ditolak';

        return back()->with('success', "Klaim kualitas #{$claim->id} berhasil {$label}.");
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
}
