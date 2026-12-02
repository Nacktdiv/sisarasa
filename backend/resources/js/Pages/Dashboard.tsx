import { Link, router, useForm } from '@inertiajs/react';
import {
    AlertCircle,
    CheckCircle2,
    Clock,
    Leaf,
    Package,
    QrCode,
    ShieldCheck,
    Store,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import DeliveryMap, { type ActiveDeliveryMapItem } from '@/Components/DeliveryMap';
import PortalLayout from '@/Layouts/PortalLayout';
import {
    formatPickupWindow,
    formatRupiah,
    getHalalBadge,
    getOrderStatusBadge,
} from '@/lib/format';
import type { DashboardMerchantSummary, RecentOrderRow } from '@/types/portal';

interface DashboardProps {
    stats: {
        merchantsCount: number;
        activeBoxesCount: number;
        totalStockAvailable: number;
        ordersCount: number;
        pendingPickupCount: number;
        totalCo2SavedKg: number;
        totalRevenue: number;
    };
    merchant: DashboardMerchantSummary | null;
    recentOrders: RecentOrderRow[];
    activeDeliveries?: ActiveDeliveryMapItem[];
}

export default function Dashboard({
    stats,
    merchant,
    recentOrders,
    activeDeliveries = [],
}: DashboardProps) {
    const [togglingMerchant, setTogglingMerchant] = useState(false);

    const verifyForm = useForm({
        qr_token: '',
    });

    const handleToggleMerchant = () => {
        if (!merchant || togglingMerchant) {
            return;
        }
        setTogglingMerchant(true);
        router.patch(
            `/merchants/${merchant.id}/toggle-active`,
            {},
            {
                preserveScroll: true,
                onFinish: () => setTogglingMerchant(false),
            },
        );
    };

    const handleVerifySubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        verifyForm.post('/pickup/verify', {
            preserveScroll: true,
            onSuccess: () => verifyForm.reset('qr_token'),
        });
    };

    const halalBadge = merchant ? getHalalBadge(merchant.halal_status) : null;

    return (
        <PortalLayout
            title="Ringkasan Toko"
            sectionLabel="SisaRasa Portal"
            merchantActive={merchant?.is_active}
        >
            {/* Outlet Operational Header */}
            <section className="rounded-2xl border border-outline-variant bg-surface-container-low p-5 sm:p-6">
                <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                    <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            {merchant ? (
                                <>
                                    <span
                                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                                            merchant.is_active
                                                ? 'bg-secondary-container text-on-secondary-container'
                                                : 'bg-surface-container-highest text-on-surface-variant'
                                        }`}
                                    >
                                        <span
                                            className={`h-2 w-2 rounded-full ${
                                                merchant.is_active ? 'bg-secondary' : 'bg-outline'
                                            }`}
                                            aria-hidden="true"
                                        />
                                        {merchant.is_active ? 'Outlet Aktif' : 'Outlet Nonaktif'}
                                    </span>
                                    {halalBadge && (
                                        <span
                                            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${halalBadge.className}`}
                                        >
                                            {halalBadge.label}
                                        </span>
                                    )}
                                </>
                            ) : (
                                <span className="rounded-full bg-surface-container-high px-2.5 py-1 text-xs font-semibold text-on-surface-variant">
                                    Belum Ada Outlet Terdaftar
                                </span>
                            )}
                        </div>

                        <h1 className="text-2xl font-bold tracking-tight text-on-surface sm:text-3xl">
                            {merchant ? merchant.store_name : 'Dashboard Operasional SisaRasa'}
                        </h1>
                        <p className="text-sm text-on-surface-variant">
                            {merchant?.address
                                ? `${merchant.address}. Kelola ketersediaan Surprise Box dan verifikasi pengambilan mandiri pembeli.`
                                : 'Pantau outlet mitra UMKM, stok harian Surprise Box, dan verifikasi QR Code pembeli.'}
                        </p>
                    </div>

                    {merchant && (
                        <div className="flex flex-wrap items-center gap-3">
                            <div className="flex items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-2.5">
                                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-container-high text-primary">
                                    <Clock className="h-4 w-4" aria-hidden="true" />
                                </div>
                                <div>
                                    <p className="text-xs font-medium text-muted">Jendela Ambil</p>
                                    <p className="text-sm font-bold text-on-surface">
                                        {formatPickupWindow(
                                            merchant.pickup_start_time,
                                            merchant.pickup_end_time,
                                        )}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-3 rounded-xl border border-outline-variant bg-surface-container px-4 py-2.5">
                                <div>
                                    <p className="text-xs font-semibold text-on-surface">
                                        Status Penerimaan
                                    </p>
                                    <p className="text-xs font-medium text-secondary">
                                        {togglingMerchant
                                            ? 'Menyimpan...'
                                            : merchant.is_active
                                              ? 'Menerima Pesanan'
                                              : 'Tutup Sementara'}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={merchant.is_active}
                                    aria-label="Ubah status penerimaan pesanan outlet"
                                    disabled={togglingMerchant}
                                    onClick={handleToggleMerchant}
                                    className={`relative flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors disabled:opacity-60 ${
                                        merchant.is_active ? 'bg-secondary' : 'bg-outline'
                                    }`}
                                >
                                    <span
                                        className={`h-5 w-5 rounded-full bg-surface-container-lowest shadow-xs transition-transform ${
                                            merchant.is_active ? 'translate-x-5' : 'translate-x-0'
                                        }`}
                                    />
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </section>

            {/* Real Database Metric Strip */}
            <section aria-label="Ringkasan metrik operasional" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-muted">Mitra UMKM Aktif</span>
                        <Store className="h-4 w-4 text-primary" aria-hidden="true" />
                    </div>
                    <p className="mt-3 text-2xl font-bold text-on-surface">{stats.merchantsCount}</p>
                    <p className="mt-1 text-xs text-on-surface-variant">
                        Terhubung di platform SisaRasa
                    </p>
                </div>

                <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-muted">Stok Surprise Box</span>
                        <Package className="h-4 w-4 text-primary-container" aria-hidden="true" />
                    </div>
                    <p className="mt-3 text-2xl font-bold text-on-surface">
                        {stats.totalStockAvailable} paket
                    </p>
                    <p className="mt-1 text-xs text-on-surface-variant">
                        Dari {stats.activeBoxesCount} varian paket aktif
                    </p>
                </div>

                <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-muted">Transaksi Rescue</span>
                        <QrCode className="h-4 w-4 text-tertiary" aria-hidden="true" />
                    </div>
                    <p className="mt-3 text-2xl font-bold text-on-surface">{stats.ordersCount}</p>
                    <p className="mt-1 text-xs text-on-surface-variant">
                        {stats.pendingPickupCount} pesanan siap diambil di kasir
                    </p>
                </div>

                <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-muted">Emisi CO2e Tercegah</span>
                        <Leaf className="h-4 w-4 text-secondary" aria-hidden="true" />
                    </div>
                    <p className="mt-3 text-2xl font-bold text-on-surface">
                        {stats.totalCo2SavedKg.toFixed(2)} kg
                    </p>
                    <p className="mt-1 text-xs text-on-surface-variant">
                        Total omzet lunas {formatRupiah(stats.totalRevenue)}
                    </p>
                </div>
            </section>

            {/* Primary Asymmetric Operational Workspace */}
            <section className="grid gap-6 lg:grid-cols-12">
                {/* Cashier QR / Token Self-Pickup Verification */}
                <div className="space-y-6 lg:col-span-7">
                    <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 sm:p-6">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-container text-primary">
                                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold text-on-surface">
                                        Verifikasi Pengambilan di Kasir
                                    </h2>
                                    <p className="text-xs text-on-surface-variant">
                                        Masukkan kode QR atau token pesanan dari aplikasi pembeli Food Hero
                                    </p>
                                </div>
                            </div>
                        </div>

                        <form onSubmit={handleVerifySubmit} className="mt-5 space-y-3" noValidate>
                            <label htmlFor="qr_token_input" className="block text-xs font-semibold text-on-surface-variant">
                                Kode Token QR Pesanan
                            </label>
                            <div className="flex flex-col gap-3 sm:flex-row">
                                <div className="relative flex-1">
                                    <QrCode
                                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
                                        aria-hidden="true"
                                    />
                                    <input
                                        id="qr_token_input"
                                        type="text"
                                        value={verifyForm.data.qr_token}
                                        onChange={(event) =>
                                            verifyForm.setData('qr_token', event.target.value)
                                        }
                                        placeholder="Contoh: SSR-ORDER-0001"
                                        aria-invalid={Boolean(verifyForm.errors.qr_token)}
                                        aria-describedby={
                                            verifyForm.errors.qr_token ? 'qr_token_error' : undefined
                                        }
                                        className="min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low py-2.5 pr-4 pl-10 text-sm font-semibold text-on-surface placeholder:font-normal placeholder:text-muted focus:border-primary focus:bg-surface-container-lowest"
                                    />
                                </div>
                                <button
                                    type="submit"
                                    disabled={verifyForm.processing}
                                    className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-primary-container px-5 py-2.5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary disabled:opacity-60"
                                >
                                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                    <span>
                                        {verifyForm.processing
                                            ? 'Memverifikasi...'
                                            : 'Verifikasi & Serahkan'}
                                    </span>
                                </button>
                            </div>

                            {verifyForm.errors.qr_token && (
                                <p
                                    id="qr_token_error"
                                    role="alert"
                                    className="flex items-center gap-1.5 text-xs font-semibold text-error"
                                >
                                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                                    <span>{verifyForm.errors.qr_token}</span>
                                </p>
                            )}
                        </form>
                    </div>

                    {/* Recent Orders Table */}
                    <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 sm:p-6">
                        <div className="flex items-center justify-between gap-3">
                            <div>
                                <h2 className="text-base font-bold text-on-surface">
                                    Antrean Pesanan Terbaru
                                </h2>
                                <p className="text-xs text-on-surface-variant">
                                    Riwayat transaksi yang tercatat di database
                                </p>
                            </div>
                            <Link
                                href="/analitik"
                                className="text-xs font-bold text-primary hover:underline"
                            >
                                Lihat Analitik
                            </Link>
                        </div>

                        {recentOrders.length === 0 ? (
                            <div className="mt-4 rounded-xl border border-dashed border-outline-variant bg-surface-container-low p-6 text-center">
                                <p className="text-sm font-semibold text-on-surface">
                                    Belum ada transaksi pesanan masuk
                                </p>
                                <p className="mt-1 text-xs text-on-surface-variant">
                                    Pesanan yang dibuat pembeli melalui aplikasi mobile akan tampil di sini beserta token QR-nya.
                                </p>
                            </div>
                        ) : (
                            <div className="mt-4 overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead>
                                        <tr className="border-b border-outline-variant text-xs font-semibold text-muted">
                                            <th className="pb-2.5 pr-3">Token QR</th>
                                            <th className="pb-2.5 pr-3">Pembeli &amp; Paket</th>
                                            <th className="pb-2.5 pr-3">Total</th>
                                            <th className="pb-2.5">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-outline-variant/60">
                                        {recentOrders.map((order) => {
                                            const badge = getOrderStatusBadge(order.order_status);
                                            return (
                                                <tr key={order.id}>
                                                    <td className="py-3 pr-3 font-mono text-xs font-semibold text-on-surface">
                                                        {order.qr_token}
                                                    </td>
                                                    <td className="py-3 pr-3">
                                                        <p className="font-semibold text-on-surface">
                                                            {order.box_title}
                                                        </p>
                                                        <p className="text-xs text-on-surface-variant">
                                                            {order.buyer_name}
                                                        </p>
                                                    </td>
                                                    <td className="py-3 pr-3 font-semibold text-on-surface">
                                                        {formatRupiah(order.total_paid)}
                                                    </td>
                                                    <td className="py-3">
                                                        <span
                                                            className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
                                                        >
                                                            {badge.label}
                                                        </span>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>

                {/* Live Surplus Inventory Breakdown */}
                <div className="lg:col-span-5">
                    <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 sm:p-6">
                        <div className="flex items-center justify-between gap-2">
                            <div>
                                <h2 className="text-base font-bold text-on-surface">
                                    Stok Surplus Outlet
                                </h2>
                                <p className="text-xs text-on-surface-variant">
                                    Paket Surprise Box milik outlet aktif
                                </p>
                            </div>
                            <Link
                                href="/stok"
                                className="text-xs font-bold text-primary hover:underline"
                            >
                                Kelola Stok
                            </Link>
                        </div>

                        {!merchant || merchant.boxes.length === 0 ? (
                            <div className="mt-4 rounded-xl border border-dashed border-outline-variant bg-surface-container-low p-6 text-center">
                                <p className="text-sm font-semibold text-on-surface">
                                    Belum ada Surprise Box terdaftar
                                </p>
                                <p className="mt-1 text-xs text-on-surface-variant">
                                    Tambahkan paket roti atau makanan surplus melalui halaman Kelola Stok Surplus.
                                </p>
                                <Link
                                    href="/stok"
                                    className="mt-4 inline-flex min-h-[40px] items-center rounded-full bg-primary-container px-4 py-2 text-xs font-semibold text-on-primary hover:bg-primary"
                                >
                                    Tambah Paket Surplus
                                </Link>
                            </div>
                        ) : (
                            <ul className="mt-4 space-y-3">
                                {merchant.boxes.map((box) => {
                                    const discountPercent = Math.round(
                                        ((box.original_price - box.discount_price) /
                                            Math.max(1, box.original_price)) *
                                            100,
                                    );
                                    const isLowStock = box.stock_available > 0 && box.stock_available <= 2;

                                    return (
                                        <li
                                            key={box.id}
                                            className="rounded-xl border border-outline-variant/80 bg-surface-container-low p-4"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <p className="text-sm font-bold text-on-surface">
                                                    {box.title}
                                                </p>
                                                <span
                                                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                                        box.stock_available === 0
                                                            ? 'bg-error-container text-on-error-container'
                                                            : isLowStock
                                                              ? 'bg-tertiary-fixed text-on-tertiary-fixed-variant'
                                                              : 'bg-secondary-container text-on-secondary-container'
                                                    }`}
                                                >
                                                    Tersisa {box.stock_available}
                                                </span>
                                            </div>
                                            <div className="mt-2 flex items-center justify-between text-xs">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-bold text-primary">
                                                        {formatRupiah(box.discount_price)}
                                                    </span>
                                                    <span className="text-muted line-through">
                                                        {formatRupiah(box.original_price)}
                                                    </span>
                                                </div>
                                                <span className="font-semibold text-on-surface-variant">
                                                    Hemat {discountPercent}%
                                                </span>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </div>
                </div>
            </section>

            {/* Active Delivery Monitor (Leaflet.js 3D Map) */}
            <section className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h2 className="text-base font-bold text-on-surface">
                            Monitor Pengantaran Delivery Live (Leaflet.js 3D)
                        </h2>
                        <p className="text-xs text-on-surface-variant">
                            Pantau posisi outlet, kurir 3D, dan titik penerima secara langsung
                        </p>
                    </div>
                    <span className="rounded-full bg-surface-container px-3 py-1 text-xs font-bold text-on-surface">
                        {activeDeliveries.length} Pengantaran Aktif
                    </span>
                </div>
                <DeliveryMap
                    deliveries={
                        activeDeliveries.length > 0
                            ? activeDeliveries
                            : merchant &&
                                typeof merchant.latitude === 'number' &&
                                typeof merchant.longitude === 'number'
                              ? [
                                    {
                                        id: 0,
                                        qr_token: 'STANDBY',
                                        store_name: merchant.store_name,
                                        merchant_lat: merchant.latitude,
                                        merchant_lng: merchant.longitude,
                                        buyer_lat: null,
                                        buyer_lng: null,
                                        driver_lat: null,
                                        driver_lng: null,
                                        delivery_status: null,
                                        food_condition_note: null,
                                    },
                                ]
                              : []
                    }
                    heightClass="h-72"
                />
            </section>
        </PortalLayout>
    );
}
