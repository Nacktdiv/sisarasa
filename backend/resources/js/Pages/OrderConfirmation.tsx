import DeliveryMap, { type ActiveDeliveryMapItem } from '@/Components/DeliveryMap';
import PortalLayout from '@/Layouts/PortalLayout';
import { formatRupiah } from '@/lib/format';
import { useForm } from '@inertiajs/react';
import { CheckCircle2, PackageCheck, QrCode, Search, Truck } from 'lucide-react';
import { type FormEvent, useMemo, useState } from 'react';

interface OrderRow {
    id: number;
    qr_token: string;
    fulfillment_type: 'pickup' | 'delivery';
    payment_status: string;
    order_status: string;
    delivery_status: string | null;
    food_condition_status: string | null;
    food_condition_note: string | null;
    delivery_address: string | null;
    total_paid: number;
    delivery_fee: number;
    buyer_name: string;
    driver_name: string | null;
    box_title: string;
    store_name: string;
    picked_up_at: string | null;
    created_at: string | null;
}

interface OrderConfirmationProps {
    orders: OrderRow[];
    activeDeliveries: ActiveDeliveryMapItem[];
    summary: {
        total_orders: number;
        ready_pickup: number;
        active_deliveries: number;
        completed: number;
    };
}

type OrderFilter = 'all' | 'pickup' | 'delivery' | 'ready_pickup';

function statusBadge(order: OrderRow): { label: string; className: string } {
    if (order.fulfillment_type === 'delivery') {
        switch (order.delivery_status) {
            case 'delivered':
                return {
                    label: 'Terkirim',
                    className: 'bg-secondary-container text-on-secondary-container',
                };
            case 'in_transit':
            case 'picked_up_by_driver':
                return {
                    label: 'Diantar Kurir',
                    className: 'bg-primary-fixed text-on-primary-fixed-variant',
                };
            case 'waiting_driver':
            case 'driver_assigned':
                return {
                    label: order.delivery_status === 'driver_assigned' ? 'Kurir Menuju Outlet' : 'Menunggu Kurir',
                    className: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
                };
            default:
                return {
                    label: order.delivery_status ?? order.order_status,
                    className: 'bg-surface-container-high text-on-surface-variant',
                };
        }
    }

    switch (order.order_status) {
        case 'picked_up':
            return {
                label: 'Sudah Diambil',
                className: 'bg-secondary-container text-on-secondary-container',
            };
        case 'paid':
            return {
                label: 'Siap Diambil',
                className: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
            };
        case 'refunded':
            return {
                label: 'Direfund',
                className: 'bg-error-container text-on-error-container',
            };
        case 'cancelled':
            return {
                label: 'Dibatalkan',
                className: 'bg-error-container text-on-error-container',
            };
        default:
            return {
                label: 'Menunggu Bayar',
                className: 'bg-surface-container-high text-on-surface-variant',
            };
    }
}

export default function OrderConfirmation({
    orders,
    activeDeliveries,
    summary,
}: OrderConfirmationProps) {
    const [searchQuery, setSearchQuery] = useState('');
    const [filter, setFilter] = useState<OrderFilter>('all');

    const verifyForm = useForm({
        qr_token: '',
    });

    const filteredOrders = useMemo(() => {
        const needle = searchQuery.trim().toLowerCase();
        return orders.filter((order) => {
            if (filter === 'pickup' && order.fulfillment_type !== 'pickup') {
                return false;
            }
            if (filter === 'delivery' && order.fulfillment_type !== 'delivery') {
                return false;
            }
            if (
                filter === 'ready_pickup' &&
                !(order.fulfillment_type === 'pickup' && order.order_status === 'paid')
            ) {
                return false;
            }
            if (!needle) {
                return true;
            }

            return (
                order.qr_token.toLowerCase().includes(needle) ||
                order.buyer_name.toLowerCase().includes(needle) ||
                order.box_title.toLowerCase().includes(needle) ||
                order.store_name.toLowerCase().includes(needle)
            );
        });
    }, [orders, searchQuery, filter]);

    const submitVerify = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!verifyForm.data.qr_token.trim()) {
            return;
        }
        verifyForm.post('/pickup/verify', {
            preserveScroll: true,
            onSuccess: () => verifyForm.reset('qr_token'),
        });
    };

    const verifyTokenDirect = (token: string) => {
        verifyForm.setData('qr_token', token);
        verifyForm.transform(() => ({ qr_token: token }));
        verifyForm.post('/pickup/verify', {
            preserveScroll: true,
            onFinish: () => verifyForm.transform((d) => d),
        });
    };

    return (
        <PortalLayout title="Pesanan & Verifikasi" sectionLabel="Operasional Mitra">
            {/* Stitch Desktop Header */}
            <section className="flex flex-col justify-between gap-4 rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 sm:flex-row sm:items-end sm:p-6">
                <div className="space-y-1.5">
                    <span className="inline-flex items-center gap-2 rounded-full bg-secondary-container/70 px-3 py-1 text-xs font-bold text-on-secondary-container">
                        <span className="h-2 w-2 rounded-full bg-secondary" aria-hidden="true" />
                        KONTROL PENGAMBILAN &amp; PENGANTARAN
                    </span>
                    <h1 className="text-2xl font-bold tracking-tight text-on-surface sm:text-3xl">
                        Konfirmasi Pesanan &amp; Antrean Pick-Up
                    </h1>
                    <p className="text-sm text-on-surface-variant">
                        Verifikasi PIN/QR pengambilan outlet sekaligus pantau pengiriman kurir aktif secara real-time.
                    </p>
                </div>

                <form
                    onSubmit={submitVerify}
                    className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center"
                >
                    <div className="relative">
                        <QrCode
                            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-primary"
                            aria-hidden="true"
                        />
                        <input
                            type="text"
                            value={verifyForm.data.qr_token}
                            onChange={(e) => verifyForm.setData('qr_token', e.target.value)}
                            placeholder="Masukkan PIN / Token QR..."
                            aria-label="Token QR pengambilan"
                            className="min-h-[42px] w-full rounded-full border border-outline-variant bg-surface-container-low py-2 pr-4 pl-10 text-sm text-on-surface placeholder:text-muted focus:border-primary focus:bg-surface-container-lowest sm:w-64"
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={verifyForm.processing}
                        className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full bg-primary-container px-5 py-2 text-xs font-semibold text-on-primary transition-colors hover:bg-primary disabled:opacity-60"
                    >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        <span>{verifyForm.processing ? 'Memverifikasi...' : 'Verifikasi Pick-Up'}</span>
                    </button>
                </form>
            </section>

            {/* 4-Card KPI Strip (Stitch Pattern) */}
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
                <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-4">
                    <p className="text-xs font-medium text-muted">Total Pesanan</p>
                    <p className="mt-1 text-2xl font-bold text-on-surface">{summary.total_orders}</p>
                </div>
                <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-4">
                    <p className="text-xs font-medium text-muted">Siap Pick-Up</p>
                    <p className="mt-1 text-2xl font-bold text-primary">{summary.ready_pickup}</p>
                </div>
                <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-4">
                    <p className="text-xs font-medium text-muted">Dalam Pengantaran</p>
                    <p className="mt-1 text-2xl font-bold text-tertiary">{summary.active_deliveries}</p>
                </div>
                <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-4">
                    <p className="text-xs font-medium text-muted">Selesai / Terselamatkan</p>
                    <p className="mt-1 text-2xl font-bold text-secondary">{summary.completed}</p>
                </div>
            </section>

            {activeDeliveries.length > 0 && (
                <section className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <Truck className="h-5 w-5 text-primary" aria-hidden="true" />
                            <h2 className="text-base font-bold text-on-surface">
                                Peta Pengiriman Kurir Aktif ({activeDeliveries.length})
                            </h2>
                        </div>
                        <span className="rounded-full bg-secondary-container px-3 py-1 text-xs font-semibold text-on-secondary-container">
                            Leaflet 3D OpenStreetMap
                        </span>
                    </div>
                    <DeliveryMap deliveries={activeDeliveries} heightClass="h-72" />
                </section>
            )}

            {/* Search & Filter Controls */}
            <section className="flex flex-col justify-between gap-3 rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                    <Search
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
                        aria-hidden="true"
                    />
                    <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Cari token QR, nama pembeli, atau outlet..."
                        aria-label="Cari pesanan"
                        className="min-h-[42px] w-full rounded-xl border border-outline-variant bg-surface-container-low py-2 pr-4 pl-10 text-sm text-on-surface placeholder:text-muted focus:border-primary focus:bg-surface-container-lowest"
                    />
                </div>

                <div className="flex flex-wrap gap-2">
                    {(
                        [
                            { id: 'all', label: 'Semua' },
                            { id: 'ready_pickup', label: 'Siap Pick-Up' },
                            { id: 'pickup', label: 'Self Pick-Up' },
                            { id: 'delivery', label: 'Pesan Antar' },
                        ] as const
                    ).map((item) => {
                        const active = filter === item.id;
                        return (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => setFilter(item.id)}
                                className={`min-h-[38px] rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                                    active
                                        ? 'bg-primary-container text-on-primary'
                                        : 'border border-outline-variant bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high'
                                }`}
                            >
                                {item.label}
                            </button>
                        );
                    })}
                </div>
            </section>

            {/* Orders Table */}
            {filteredOrders.length === 0 ? (
                <section className="rounded-2xl border border-dashed border-outline-variant bg-surface-container-lowest p-8 text-center">
                    <PackageCheck className="mx-auto h-8 w-8 text-muted" aria-hidden="true" />
                    <h2 className="mt-3 text-base font-bold text-on-surface">
                        Belum ada pesanan sesuai filter
                    </h2>
                    <p className="mt-1 text-sm text-on-surface-variant">
                        Pesanan baru dari aplikasi mobile akan tampil otomatis di daftar ini.
                    </p>
                </section>
            ) : (
                <section className="overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-lowest">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead>
                                <tr className="border-b border-outline-variant bg-surface-container-low text-xs font-semibold text-muted">
                                    <th className="px-5 py-3.5">Token / Pembeli</th>
                                    <th className="px-4 py-3.5">Paket &amp; Outlet</th>
                                    <th className="px-4 py-3.5">Layanan</th>
                                    <th className="px-4 py-3.5">Total Bayar</th>
                                    <th className="px-4 py-3.5">Status</th>
                                    <th className="px-5 py-3.5 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-outline-variant/60">
                                {filteredOrders.map((order) => {
                                    const badge = statusBadge(order);
                                    const canVerifyPickup =
                                        order.fulfillment_type === 'pickup' && order.order_status === 'paid';

                                    return (
                                        <tr key={order.id} className="hover:bg-surface-container-low/50">
                                            <td className="px-5 py-4">
                                                <p className="font-mono text-xs font-bold text-primary">
                                                    {order.qr_token}
                                                </p>
                                                <p className="font-semibold text-on-surface">{order.buyer_name}</p>
                                                {order.driver_name && (
                                                    <p className="text-xs text-muted">Kurir: {order.driver_name}</p>
                                                )}
                                            </td>
                                            <td className="px-4 py-4">
                                                <p className="font-semibold text-on-surface">{order.box_title}</p>
                                                <p className="text-xs text-on-surface-variant">{order.store_name}</p>
                                                {order.food_condition_note && (
                                                    <p className="mt-0.5 line-clamp-1 text-xs text-secondary">
                                                        {order.food_condition_note}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-4 py-4">
                                                <span className="inline-flex rounded-full bg-surface-container-high px-2.5 py-0.5 text-xs font-semibold text-on-surface">
                                                    {order.fulfillment_type === 'delivery'
                                                        ? 'Pesan Antar'
                                                        : 'Self Pick-Up'}
                                                </span>
                                                {order.delivery_address && (
                                                    <p className="mt-1 max-w-[220px] truncate text-xs text-muted">
                                                        {order.delivery_address}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-4 py-4">
                                                <p className="font-bold text-on-surface">
                                                    {formatRupiah(order.total_paid)}
                                                </p>
                                                {order.delivery_fee > 0 && (
                                                    <p className="text-xs text-muted">
                                                        Ongkir {formatRupiah(order.delivery_fee)}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-4 py-4">
                                                <span
                                                    className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
                                                >
                                                    {badge.label}
                                                </span>
                                            </td>
                                            <td className="px-5 py-4 text-right">
                                                {canVerifyPickup ? (
                                                    <button
                                                        type="button"
                                                        disabled={verifyForm.processing}
                                                        onClick={() => verifyTokenDirect(order.qr_token)}
                                                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-secondary px-3.5 py-1.5 text-xs font-semibold text-on-secondary transition-opacity hover:opacity-90 disabled:opacity-50"
                                                    >
                                                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                                        <span>Konfirmasi</span>
                                                    </button>
                                                ) : (
                                                    <span className="text-xs text-muted">-</span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}
        </PortalLayout>
    );
}
