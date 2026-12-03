import DeliveryMap, { type ActiveDeliveryMapItem } from '@/Components/DeliveryMap';
import {
    Badge,
    BadgeText,
    Box,
    Button,
    ButtonSpinner,
    ButtonText,
    Card,
    Divider,
    Heading,
    HStack,
    Input,
    InputField,
    Table,
    TableBody,
    TableData,
    TableHead,
    TableHeader,
    TableRow,
    Text,
    VStack,
} from '@/Components/ui';
import PortalLayout from '@/Layouts/PortalLayout';
import { formatRupiah, getClaimStatusBadge } from '@/lib/format';
import type { QualityClaimRow } from '@/types/portal';
import { router, useForm } from '@inertiajs/react';
import {
    CheckCircle2,
    PackageCheck,
    QrCode,
    Search,
    ShieldAlert,
    Star,
    Truck,
    XCircle,
} from 'lucide-react';
import { type FormEvent, useMemo, useState } from 'react';

interface OrderRow {
    id: number;
    qr_token: string;
    fulfillment_type: 'pickup' | 'delivery';
    payment_status: string;
    order_status: string;
    delivery_status: string | null;
    lifecycle_status?: string | null;
    food_condition_status: string | null;
    food_condition_note: string | null;
    delivery_address: string | null;
    total_paid: number;
    delivery_fee: number;
    buyer_name: string;
    driver_name: string | null;
    box_title: string;
    store_name: string;
    review_rating?: number | null;
    refund_requested?: boolean;
    claim_status?: string | null;
    picked_up_at: string | null;
    created_at: string | null;
}

interface OrderConfirmationProps {
    orders: OrderRow[];
    activeDeliveries: ActiveDeliveryMapItem[];
    claims?: QualityClaimRow[];
    summary: {
        total_orders: number;
        ready_pickup: number;
        active_deliveries: number;
        completed: number;
        pending_refunds?: number;
    };
}

type OrderFilter = 'all' | 'pickup' | 'delivery' | 'ready_pickup';

function statusBadge(order: OrderRow): { label: string; className: string } {
    if (order.order_status === 'refunded') {
        return {
            label: 'Direfund',
            className: 'bg-error-container text-on-error-container',
        };
    }

    if (order.payment_status !== 'paid') {
        return {
            label: 'Belum Dibayar',
            className: 'bg-surface-container-high text-on-surface-variant',
        };
    }

    if (order.fulfillment_type === 'delivery') {
        switch (order.delivery_status) {
            case 'delivered':
                return {
                    label: 'Diterima',
                    className: 'bg-secondary-container text-on-secondary-container',
                };
            case 'on_the_way':
            case 'in_transit':
                return {
                    label: 'Diantar',
                    className: 'bg-primary-fixed text-on-primary-fixed-variant',
                };
            case 'picking_up':
            case 'picked_up_by_driver':
                return {
                    label: 'Diambil Kurir',
                    className: 'bg-primary-fixed text-on-primary-fixed-variant',
                };
            case 'assigned':
            case 'driver_assigned':
                return {
                    label: 'Diproses Kurir',
                    className: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
                };
            default:
                return {
                    label: 'Mencari Driver',
                    className: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
                };
        }
    }

    switch (order.order_status) {
        case 'picked_up':
            return {
                label: 'Diterima',
                className: 'bg-secondary-container text-on-secondary-container',
            };
        case 'paid':
            return {
                label: 'Diproses / Siap Diambil',
                className: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
            };
        case 'cancelled':
            return {
                label: 'Dibatalkan',
                className: 'bg-error-container text-on-error-container',
            };
        default:
            return {
                label: 'Belum Dibayar',
                className: 'bg-surface-container-high text-on-surface-variant',
            };
    }
}

export default function OrderConfirmation({
    orders,
    activeDeliveries,
    claims = [],
    summary,
}: OrderConfirmationProps) {
    const [searchQuery, setSearchQuery] = useState('');
    const [filter, setFilter] = useState<OrderFilter>('all');
    const [updatingClaimId, setUpdatingClaimId] = useState<number | null>(null);

    const handleClaimAction = (claimId: number, status: 'approved' | 'rejected') => {
        setUpdatingClaimId(claimId);
        router.patch(
            `/klaim/${claimId}`,
            { claim_status: status },
            {
                preserveScroll: true,
                onFinish: () => setUpdatingClaimId(null),
            },
        );
    };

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
            {/* Header & Direct Token Verify */}
            <Card
                as="section"
                className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"
            >
                <VStack space="xs">
                    <Heading as="h1" size="2xl">
                        Konfirmasi Pesanan &amp; Pick-Up
                    </Heading>
                    <Text size="sm" muted>
                        Verifikasi PIN/QR pengambilan outlet sekaligus pantau pengiriman kurir aktif.
                    </Text>
                </VStack>

                <form
                    onSubmit={submitVerify}
                    className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center"
                >
                    <Input className="rounded-full sm:w-64">
                        <QrCode className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                        <InputField
                            type="text"
                            embedded
                            value={verifyForm.data.qr_token}
                            onChange={(e) => verifyForm.setData('qr_token', e.target.value)}
                            placeholder="Masukkan PIN / Token QR..."
                            aria-label="Token QR pengambilan"
                        />
                    </Input>
                    <Button type="submit" disabled={verifyForm.processing}>
                        {verifyForm.processing ? (
                            <ButtonSpinner />
                        ) : (
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        )}
                        <ButtonText className="text-xs">
                            {verifyForm.processing ? 'Memverifikasi...' : 'Verifikasi Pick-Up'}
                        </ButtonText>
                    </Button>
                </form>
            </Card>

            {/* KPI Strip */}
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
                <Card size="sm">
                    <Text size="xs" className="font-medium text-muted">
                        Total Pesanan
                    </Text>
                    <Heading size="2xl" className="mt-1">
                        {summary.total_orders}
                    </Heading>
                </Card>
                <Card size="sm">
                    <Text size="xs" className="font-medium text-muted">
                        Siap Pick-Up
                    </Text>
                    <Heading size="2xl" className="mt-1 text-primary">
                        {summary.ready_pickup}
                    </Heading>
                </Card>
                <Card size="sm">
                    <Text size="xs" className="font-medium text-muted">
                        Dalam Pengantaran
                    </Text>
                    <Heading size="2xl" className="mt-1 text-tertiary">
                        {summary.active_deliveries}
                    </Heading>
                </Card>
                <Card size="sm">
                    <Text size="xs" className="font-medium text-muted">
                        Selesai
                    </Text>
                    <Heading size="2xl" className="mt-1 text-secondary">
                        {summary.completed}
                    </Heading>
                </Card>
            </section>

            {activeDeliveries.length > 0 && (
                <Card as="section" className="p-5">
                    <VStack space="md">
                        <HStack className="flex-wrap justify-between gap-2">
                            <HStack space="sm">
                                <Truck className="h-5 w-5 text-primary" aria-hidden="true" />
                                <Heading as="h2" size="md">
                                    Peta Pengiriman Kurir Aktif ({activeDeliveries.length})
                                </Heading>
                            </HStack>
                            <Badge variant="success">
                                <BadgeText>Leaflet 3D OpenStreetMap</BadgeText>
                            </Badge>
                        </HStack>
                        <DeliveryMap deliveries={activeDeliveries} heightClass="h-72" />
                    </VStack>
                </Card>
            )}

            {/* Search & Filter Controls */}
            <Card
                as="section"
                size="sm"
                className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"
            >
                <Input className="flex-1">
                    <Search className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                    <InputField
                        type="search"
                        embedded
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Cari token QR, nama pembeli, atau outlet..."
                        aria-label="Cari pesanan"
                    />
                </Input>

                <HStack space="sm" className="flex-wrap">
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
                            <Button
                                key={item.id}
                                type="button"
                                size="sm"
                                variant={active ? 'default' : 'outline'}
                                onClick={() => setFilter(item.id)}
                                className="min-h-[38px]"
                            >
                                <ButtonText>{item.label}</ButtonText>
                            </Button>
                        );
                    })}
                </HStack>
            </Card>

            {/* Orders Table */}
            {filteredOrders.length === 0 ? (
                <Card as="section" className="border-dashed p-8 text-center">
                    <PackageCheck className="mx-auto h-8 w-8 text-muted" aria-hidden="true" />
                    <Heading as="h2" size="md" className="mt-3">
                        Belum ada pesanan sesuai filter
                    </Heading>
                    <Text size="sm" muted className="mt-1">
                        Pesanan baru dari aplikasi mobile akan tampil otomatis di daftar ini.
                    </Text>
                </Card>
            ) : (
                <Card as="section" size="none" className="overflow-hidden">
                    <Box className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="px-5 py-3.5">Token / Pembeli</TableHead>
                                    <TableHead className="px-4 py-3.5">Paket &amp; Outlet</TableHead>
                                    <TableHead className="px-4 py-3.5">Layanan</TableHead>
                                    <TableHead className="px-4 py-3.5">Total Bayar</TableHead>
                                    <TableHead className="px-4 py-3.5">Status</TableHead>
                                    <TableHead className="px-5 py-3.5 text-right">Aksi</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredOrders.map((order) => {
                                    const badge = statusBadge(order);
                                    const canVerifyPickup =
                                        order.payment_status === 'paid' &&
                                        order.fulfillment_type === 'pickup' &&
                                        order.order_status === 'paid';

                                    return (
                                        <TableRow key={order.id}>
                                            <TableData className="px-5 py-4">
                                                <Text size="xs" bold className="font-mono text-primary">
                                                    {order.qr_token}
                                                </Text>
                                                <Text size="sm" bold>
                                                    {order.buyer_name}
                                                </Text>
                                                {order.driver_name && (
                                                    <Text size="xs" className="text-muted">
                                                        Kurir: {order.driver_name}
                                                    </Text>
                                                )}
                                            </TableData>
                                            <TableData className="px-4 py-4">
                                                <Text size="sm" bold>
                                                    {order.box_title}
                                                </Text>
                                                <Text size="xs" muted>
                                                    {order.store_name}
                                                </Text>
                                                {order.food_condition_note && (
                                                    <Text
                                                        size="xs"
                                                        className="mt-0.5 line-clamp-1 text-secondary"
                                                    >
                                                        {order.food_condition_note}
                                                    </Text>
                                                )}
                                            </TableData>
                                            <TableData className="px-4 py-4">
                                                <Badge variant="muted">
                                                    <BadgeText>
                                                        {order.fulfillment_type === 'delivery'
                                                            ? 'Pesan Antar'
                                                            : 'Self Pick-Up'}
                                                    </BadgeText>
                                                </Badge>
                                                {order.delivery_address && (
                                                    <Text
                                                        size="xs"
                                                        isTruncated
                                                        className="mt-1 max-w-[220px] text-muted"
                                                    >
                                                        {order.delivery_address}
                                                    </Text>
                                                )}
                                            </TableData>
                                            <TableData className="px-4 py-4">
                                                <Text size="sm" bold>
                                                    {formatRupiah(order.total_paid)}
                                                </Text>
                                                {order.delivery_fee > 0 && (
                                                    <Text size="xs" className="text-muted">
                                                        Ongkir {formatRupiah(order.delivery_fee)}
                                                    </Text>
                                                )}
                                            </TableData>
                                            <TableData className="px-4 py-4">
                                                <span
                                                    className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
                                                >
                                                    {badge.label}
                                                </span>
                                            </TableData>
                                            <TableData className="px-5 py-4 text-right">
                                                {canVerifyPickup ? (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="secondary"
                                                        disabled={verifyForm.processing}
                                                        onClick={() =>
                                                            verifyTokenDirect(order.qr_token)
                                                        }
                                                        className="min-h-[36px]"
                                                    >
                                                        <CheckCircle2
                                                            className="h-3.5 w-3.5"
                                                            aria-hidden="true"
                                                        />
                                                        <ButtonText>Konfirmasi</ButtonText>
                                                    </Button>
                                                ) : (
                                                    <Text as="span" size="xs" className="text-muted">
                                                        -
                                                    </Text>
                                                )}
                                            </TableData>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    </Box>
                </Card>
            )}

            {/* Post-Receipt Reviews & Merchant Refund Decisions */}
            <Card as="section">
                <VStack space="lg">
                    <HStack className="flex-wrap justify-between gap-3">
                        <VStack space="xs">
                            <Heading as="h2" size="md">
                                Ulasan Pasca-Terima &amp; Keputusan Refund
                            </Heading>
                            <Text size="xs" muted>
                                Rating pembeli, perbandingan foto AI, dan persetujuan refund oleh mitra.
                            </Text>
                        </VStack>
                        <Badge variant="muted" className="px-3 py-1 font-bold">
                            <BadgeText>{claims.length} Ulasan</BadgeText>
                        </Badge>
                    </HStack>

                    {claims.length === 0 ? (
                        <Box className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low p-6 text-center">
                            <ShieldAlert className="mx-auto h-7 w-7 text-muted" aria-hidden="true" />
                            <Text size="sm" bold className="mt-2">
                                Belum ada ulasan atau pengajuan refund
                            </Text>
                            <Text size="xs" muted className="mt-1">
                                Ulasan dan hasil evaluasi foto AI dari pembeli akan muncul di sini.
                            </Text>
                        </Box>
                    ) : (
                        <VStack space="md">
                            {claims.map((claim, idx) => {
                                const badge = getClaimStatusBadge(claim.claim_status);
                                const isBusy = updatingClaimId === claim.id;
                                const verdict = claim.ai_verdict_json ?? {};
                                const consistency =
                                    typeof verdict.consistency_verdict === 'string'
                                        ? verdict.consistency_verdict
                                        : null;
                                const consistencyVariant: 'success' | 'destructive' | 'muted' =
                                    consistency === 'sesuai_klaim'
                                        ? 'success'
                                        : consistency === 'tidak_sesuai_klaim'
                                          ? 'destructive'
                                          : 'muted';
                                const consistencyLabel =
                                    consistency === 'sesuai_klaim'
                                        ? 'AI: Sesuai Klaim'
                                        : consistency === 'tidak_sesuai_klaim'
                                          ? 'AI: Tidak Sesuai'
                                          : 'AI: Perlu Tinjauan';
                                const sellerClaimLabel =
                                    claim.edibility_status === 'compost_only'
                                        ? 'Kompos Organik'
                                        : claim.edibility_status === 'animal_feed'
                                          ? 'Pakan Ternak'
                                          : 'Layak Makan';
                                const safePhotoUrl =
                                    claim.photo_url &&
                                    (claim.photo_url.startsWith('/') ||
                                        claim.photo_url.startsWith('https://') ||
                                        claim.photo_url.startsWith('http://'))
                                        ? claim.photo_url
                                        : null;

                                return (
                                    <VStack key={claim.id} space="md">
                                        {idx > 0 && <Divider />}
                                        <Box className="flex flex-col justify-between gap-4 pt-1 sm:flex-row sm:items-center">
                                            <Box className="flex items-start gap-3">
                                                {safePhotoUrl && (
                                                    <a
                                                        href={safePhotoUrl}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        aria-label={`Buka foto bukti pesanan ${claim.qr_token}`}
                                                        className="block h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-outline-variant bg-surface-container"
                                                    >
                                                        <img
                                                            src={safePhotoUrl}
                                                            alt={`Bukti penerimaan ${claim.qr_token}`}
                                                            className="h-full w-full object-cover"
                                                        />
                                                    </a>
                                                )}

                                                <VStack space="xs">
                                                    <HStack space="sm" className="flex-wrap">
                                                        <Text
                                                            as="span"
                                                            size="xs"
                                                            bold
                                                            className="font-mono text-primary"
                                                        >
                                                            {claim.qr_token}
                                                        </Text>
                                                        <span
                                                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
                                                        >
                                                            {badge.label}
                                                        </span>
                                                        <Badge variant="muted">
                                                            <BadgeText>
                                                                Klaim: {sellerClaimLabel}
                                                            </BadgeText>
                                                        </Badge>
                                                        <Badge variant={consistencyVariant}>
                                                            <BadgeText>{consistencyLabel}</BadgeText>
                                                        </Badge>
                                                    </HStack>

                                                    <HStack space="sm" className="flex-wrap">
                                                        <Text size="sm" bold>
                                                            {claim.box_title} — {claim.buyer_name}
                                                        </Text>
                                                        {claim.rating !== null &&
                                                            claim.rating !== undefined && (
                                                                <Badge variant="warning">
                                                                    <Star
                                                                        className="h-3 w-3 fill-current"
                                                                        aria-hidden="true"
                                                                    />
                                                                    <BadgeText>
                                                                        {claim.rating}/5
                                                                    </BadgeText>
                                                                </Badge>
                                                            )}
                                                    </HStack>

                                                    {claim.buyer_notes && (
                                                        <Text size="xs" muted>
                                                            Pesan pembeli: &ldquo;{claim.buyer_notes}
                                                            &rdquo;
                                                        </Text>
                                                    )}

                                                    {typeof verdict.summary === 'string' &&
                                                        verdict.summary !== '' && (
                                                            <Text
                                                                size="xs"
                                                                className="font-medium text-primary"
                                                            >
                                                                Evaluasi AI: {verdict.summary}
                                                            </Text>
                                                        )}
                                                </VStack>
                                            </Box>

                                            {claim.refund_requested && (
                                                <HStack space="sm" className="flex-wrap">
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="secondary"
                                                        disabled={
                                                            isBusy ||
                                                            claim.claim_status === 'approved'
                                                        }
                                                        onClick={() =>
                                                            handleClaimAction(claim.id, 'approved')
                                                        }
                                                        className="rounded-xl"
                                                    >
                                                        <CheckCircle2
                                                            className="h-4 w-4"
                                                            aria-hidden="true"
                                                        />
                                                        <ButtonText>Setujui Refund</ButtonText>
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="destructive"
                                                        disabled={
                                                            isBusy ||
                                                            claim.claim_status === 'rejected'
                                                        }
                                                        onClick={() =>
                                                            handleClaimAction(claim.id, 'rejected')
                                                        }
                                                        className="rounded-xl"
                                                    >
                                                        <XCircle
                                                            className="h-4 w-4"
                                                            aria-hidden="true"
                                                        />
                                                        <ButtonText>Tolak</ButtonText>
                                                    </Button>
                                                </HStack>
                                            )}
                                        </Box>
                                    </VStack>
                                );
                            })}
                        </VStack>
                    )}
                </VStack>
            </Card>
        </PortalLayout>
    );
}
