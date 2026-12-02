import {
    CheckCircle2,
    Download,
    Leaf,
    Package,
    ShieldAlert,
    Store,
} from 'lucide-react';
import PortalLayout from '@/Layouts/PortalLayout';
import { formatRupiah, getClaimStatusBadge } from '@/lib/format';
import type { InteractionRow, QualityClaimRow } from '@/types/portal';

interface AnalyticsAndClaimsProps {
    metrics: {
        totalMerchants: number;
        activeMerchants: number;
        totalBoxes: number;
        totalStockAvailable: number;
        totalOrders: number;
        pickedUpOrders: number;
        totalBuyers?: number;
        totalDrivers?: number;
        totalRevenue: number;
        totalCo2SavedKg: number;
        totalMoneySaved: number;
    };
    halalBreakdown: {
        verified_mui: number;
        self_declare: number;
        non_halal: number;
    };
    claims: QualityClaimRow[];
    interactions?: InteractionRow[];
}

export default function AnalyticsAndClaims({
    metrics,
    halalBreakdown,
    claims,
    interactions = [],
}: AnalyticsAndClaimsProps) {

    const totalHalalClassified = Math.max(
        1,
        halalBreakdown.verified_mui + halalBreakdown.self_declare + halalBreakdown.non_halal,
    );

    const halalRows = [
        {
            label: 'Verified Halal (MUI/BPJPH)',
            count: halalBreakdown.verified_mui,
            barClass: 'bg-secondary',
        },
        {
            label: 'Muslim-Friendly (Self-Declare)',
            count: halalBreakdown.self_declare,
            barClass: 'bg-tertiary',
        },
        {
            label: 'Non-Halal',
            count: halalBreakdown.non_halal,
            barClass: 'bg-error',
        },
    ];

    return (
        <PortalLayout title="Analitik & Klaim" sectionLabel="Super Admin">
            {/* Header & Real CSV Export */}
            <section className="flex flex-col justify-between gap-4 rounded-2xl border border-outline-variant bg-surface-container-low p-5 sm:flex-row sm:items-center sm:p-6">
                <div className="space-y-1">
                    <h1 className="text-2xl font-bold tracking-tight text-on-surface">
                        Analitik Dampak &amp; Klaim Kualitas
                    </h1>
                    <p className="text-sm text-on-surface-variant">
                        Ringkasan metrik penyelamatan pangan dari database serta tinjauan klaim kualitas foto pembeli.
                    </p>
                </div>

                <a
                    href="/analitik/export"
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full bg-primary-container px-5 py-2.5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary"
                >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>Ekspor Rekap CSV</span>
                </a>
            </section>

            {/* Platform Impact Metrics */}
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-muted">Total Emisi Tercegah</span>
                        <Leaf className="h-4 w-4 text-secondary" aria-hidden="true" />
                    </div>
                    <p className="mt-3 text-2xl font-bold text-secondary">
                        {metrics.totalCo2SavedKg.toFixed(2)} kg
                    </p>
                    <p className="mt-1 text-xs text-on-surface-variant">
                        Akumulasi CO2e seluruh pengguna
                    </p>
                </div>

                <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-muted">Penghematan Pembeli</span>
                        <Package className="h-4 w-4 text-primary" aria-hidden="true" />
                    </div>
                    <p className="mt-3 text-2xl font-bold text-on-surface">
                        {formatRupiah(metrics.totalMoneySaved)}
                    </p>
                    <p className="mt-1 text-xs text-on-surface-variant">
                        Dari harga normal ke harga rescue
                    </p>
                </div>

                <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-muted">Pesanan Terambil</span>
                        <CheckCircle2 className="h-4 w-4 text-secondary" aria-hidden="true" />
                    </div>
                    <p className="mt-3 text-2xl font-bold text-on-surface">
                        {metrics.pickedUpOrders} / {metrics.totalOrders}
                    </p>
                    <p className="mt-1 text-xs text-on-surface-variant">
                        Omzet lunas {formatRupiah(metrics.totalRevenue)}
                    </p>
                </div>

                <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-muted">Jaringan Mitra</span>
                        <Store className="h-4 w-4 text-primary-container" aria-hidden="true" />
                    </div>
                    <p className="mt-3 text-2xl font-bold text-on-surface">
                        {metrics.activeMerchants} / {metrics.totalMerchants}
                    </p>
                    <p className="mt-1 text-xs text-on-surface-variant">
                        {metrics.totalStockAvailable} box tersedia dari {metrics.totalBoxes} varian
                    </p>
                </div>
            </section>

            {/* Halal Distribution + Quality Claims Review */}
            <section className="grid gap-6 lg:grid-cols-12">
                <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 sm:p-6 lg:col-span-4">
                    <h2 className="text-base font-bold text-on-surface">
                        Sebaran Status Halal Mitra
                    </h2>
                    <p className="mt-1 text-xs text-on-surface-variant">
                        Proporsi outlet berdasarkan status sertifikasi di database
                    </p>

                    <div className="mt-5 space-y-4">
                        {halalRows.map((row) => {
                            const widthPct = Math.round((row.count / totalHalalClassified) * 100);
                            return (
                                <div key={row.label} className="space-y-1.5">
                                    <div className="flex items-center justify-between text-xs font-semibold">
                                        <span className="text-on-surface">{row.label}</span>
                                        <span className="text-muted">
                                            {row.count} ({widthPct}%)
                                        </span>
                                    </div>
                                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-container">
                                        <div
                                            className={`h-full rounded-full ${row.barClass}`}
                                            style={{ width: `${widthPct}%` }}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 sm:p-6 lg:col-span-8">
                    <div className="flex items-center justify-between gap-3">
                        <div>
                            <h2 className="text-base font-bold text-on-surface">
                                Antrean Review Klaim Kualitas
                            </h2>
                            <p className="text-xs text-on-surface-variant">
                                Tindak lanjuti klaim kondisi makanan beserta hasil evaluasi AI jika tersedia
                            </p>
                        </div>
                        <span className="rounded-full bg-surface-container px-3 py-1 text-xs font-bold text-on-surface">
                            {claims.length} Klaim
                        </span>
                    </div>

                    {claims.length === 0 ? (
                        <div className="mt-5 rounded-xl border border-dashed border-outline-variant bg-surface-container-low p-8 text-center">
                            <ShieldAlert className="mx-auto h-7 w-7 text-muted" aria-hidden="true" />
                            <p className="mt-2 text-sm font-bold text-on-surface">
                                Belum ada klaim kualitas makanan
                            </p>
                            <p className="mt-1 text-xs text-on-surface-variant">
                                Jika pembeli mengajukan klaim foto beserta verifikasi Gemini Vision AI, daftar klaim akan tampil di sini untuk disetujui atau ditolak.
                            </p>
                        </div>
                    ) : (
                        <ul className="mt-4 space-y-3">
                            {claims.map((claim) => {
                                const badge = getClaimStatusBadge(claim.claim_status);
                                const safePhotoUrl =
                                    claim.photo_url &&
                                    (claim.photo_url.startsWith('/') ||
                                        claim.photo_url.startsWith('https://') ||
                                        claim.photo_url.startsWith('http://'))
                                        ? claim.photo_url
                                        : null;

                                return (
                                    <li
                                        key={claim.id}
                                        className="flex flex-col justify-between gap-4 rounded-xl border border-outline-variant bg-surface-container-low p-4 sm:flex-row sm:items-center"
                                    >
                                        <div className="flex items-start gap-3">
                                            {safePhotoUrl && (
                                                <a
                                                    href={safePhotoUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    aria-label={`Buka foto bukti klaim ${claim.qr_token}`}
                                                    className="block h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-outline-variant bg-surface-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                                                >
                                                    <img
                                                        src={safePhotoUrl}
                                                        alt={`Bukti klaim kualitas ${claim.qr_token}`}
                                                        className="h-full w-full object-cover"
                                                    />
                                                </a>
                                            )}

                                            <div className="space-y-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="font-mono text-xs font-bold text-primary">
                                                        {claim.qr_token}
                                                    </span>
                                                    <span
                                                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
                                                    >
                                                        {badge.label}
                                                    </span>
                                                </div>
                                                <p className="text-sm font-bold text-on-surface">
                                                    {claim.box_title} ({claim.store_name})
                                                </p>
                                                <p className="text-xs text-on-surface-variant">
                                                    Pelapor: {claim.buyer_name}
                                                </p>
                                                {claim.ai_verdict_json && (
                                                    <p className="text-xs font-medium text-primary">
                                                        Ringkasan Evaluasi AI:{' '}
                                                        {typeof claim.ai_verdict_json.summary === 'string'
                                                            ? claim.ai_verdict_json.summary
                                                            : JSON.stringify(claim.ai_verdict_json)}
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="inline-flex min-h-[36px] items-center rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-xs font-semibold text-on-surface-variant">
                                                Keputusan Refund oleh Mitra Outlet
                                            </span>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>
            </section>

            {/* Read-Only Monitoring of Buyer <-> Merchant <-> Driver Interactions */}
            <section className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h2 className="text-base font-bold text-on-surface">
                            Pantauan Interaksi Pembeli, Driver &amp; Mitra (Read-Only)
                        </h2>
                        <p className="text-xs text-on-surface-variant">
                            Rekam jejak transaksi dan pengantaran aktif tanpa tombol intervensi operasional Admin.
                        </p>
                    </div>
                    <span className="rounded-full bg-surface-container px-3 py-1 text-xs font-bold text-on-surface">
                        {interactions.length} Transaksi Terbaru
                    </span>
                </div>

                {interactions.length === 0 ? (
                    <p className="mt-4 text-sm text-on-surface-variant">
                        Belum ada interaksi pesanan yang tercatat.
                    </p>
                ) : (
                    <div className="mt-4 overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead>
                                <tr className="border-b border-outline-variant bg-surface-container-low text-muted">
                                    <th className="px-3 py-2.5 font-semibold">Token</th>
                                    <th className="px-3 py-2.5 font-semibold">Pembeli</th>
                                    <th className="px-3 py-2.5 font-semibold">Mitra &amp; Paket</th>
                                    <th className="px-3 py-2.5 font-semibold">Driver</th>
                                    <th className="px-3 py-2.5 font-semibold">Status</th>
                                    <th className="px-3 py-2.5 text-right font-semibold">Nilai</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-outline-variant/60">
                                {interactions.map((row) => (
                                    <tr key={row.id}>
                                        <td className="px-3 py-2.5 font-mono font-bold text-primary">
                                            {row.qr_token}
                                        </td>
                                        <td className="px-3 py-2.5 font-semibold text-on-surface">
                                            {row.buyer_name}
                                        </td>
                                        <td className="px-3 py-2.5">
                                            <p className="font-semibold text-on-surface">
                                                {row.store_name}
                                            </p>
                                            <p className="text-on-surface-variant">{row.box_title}</p>
                                        </td>
                                        <td className="px-3 py-2.5 text-on-surface-variant">
                                            {row.fulfillment_type === 'delivery'
                                                ? row.driver_name ?? 'Menunggu Driver'
                                                : 'Self Pick-Up'}
                                        </td>
                                        <td className="px-3 py-2.5">
                                            <span className="rounded-full bg-surface-container-high px-2.5 py-0.5 font-semibold text-on-surface">
                                                {row.lifecycle_status}
                                            </span>
                                        </td>
                                        <td className="px-3 py-2.5 text-right font-bold text-on-surface">
                                            {formatRupiah(row.total_paid)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </PortalLayout>
    );
}
