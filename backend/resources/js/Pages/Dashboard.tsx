import { Link, router, useForm } from '@inertiajs/react';
import {
    AlertCircle,
    CheckCircle2,
    Leaf,
    Package,
    QrCode,
    ShieldCheck,
    Store,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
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
    FormControl,
    FormControlError,
    FormControlErrorText,
    FormControlLabel,
    FormControlLabelText,
    Heading,
    HStack,
    Input,
    InputField,
    Switch,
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
import {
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
            {/* Outlet Header */}
            <Card as="section" variant="subtle">
                <Box className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                    <VStack space="sm">
                        <HStack space="sm" className="flex-wrap">
                            {merchant ? (
                                <>
                                    <Badge variant={merchant.is_active ? 'success' : 'muted'}>
                                        <span
                                            className={`h-2 w-2 rounded-full ${
                                                merchant.is_active ? 'bg-secondary' : 'bg-outline'
                                            }`}
                                            aria-hidden="true"
                                        />
                                        <BadgeText>
                                            {merchant.is_active ? 'Outlet Aktif' : 'Outlet Nonaktif'}
                                        </BadgeText>
                                    </Badge>
                                    {halalBadge && (
                                        <span
                                            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${halalBadge.className}`}
                                        >
                                            {halalBadge.label}
                                        </span>
                                    )}
                                </>
                            ) : (
                                <Badge variant="muted">
                                    <BadgeText>Belum Ada Outlet Terdaftar</BadgeText>
                                </Badge>
                            )}
                        </HStack>

                        <Heading as="h1" size="2xl">
                            {merchant ? merchant.store_name : 'Dashboard Operasional SisaRasa'}
                        </Heading>
                        <Text size="sm" muted>
                            {merchant?.address
                                ? `${merchant.address}. Kelola stok Surprise Box dan verifikasi pengambilan.`
                                : 'Pantau outlet mitra UMKM, stok harian, dan verifikasi QR Code pembeli.'}
                        </Text>
                    </VStack>

                    {merchant && (
                        <HStack
                            space="md"
                            className="rounded-xl border border-outline-variant bg-surface-container px-4 py-2.5"
                        >
                            <VStack>
                                <Text size="xs" bold>
                                    Status Penerimaan
                                </Text>
                                <Text size="xs" className="font-medium text-secondary">
                                    {togglingMerchant
                                        ? 'Menyimpan...'
                                        : merchant.is_active
                                          ? 'Menerima Pesanan'
                                          : 'Tutup Sementara'}
                                </Text>
                            </VStack>
                            <Switch
                                value={merchant.is_active}
                                isDisabled={togglingMerchant}
                                onValueChange={handleToggleMerchant}
                                aria-label="Ubah status penerimaan pesanan outlet"
                            />
                        </HStack>
                    )}
                </Box>
            </Card>

            {/* Metric Strip */}
            <section
                aria-label="Ringkasan metrik operasional"
                className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
                <Card className="p-5 sm:p-5">
                    <HStack className="justify-between">
                        <Text size="xs" bold className="text-muted">
                            Mitra UMKM Aktif
                        </Text>
                        <Store className="h-4 w-4 text-primary" aria-hidden="true" />
                    </HStack>
                    <Heading size="2xl" className="mt-3">
                        {stats.merchantsCount}
                    </Heading>
                    <Text size="xs" muted className="mt-1">
                        Terhubung di platform SisaRasa
                    </Text>
                </Card>

                <Card className="p-5 sm:p-5">
                    <HStack className="justify-between">
                        <Text size="xs" bold className="text-muted">
                            Stok Surprise Box
                        </Text>
                        <Package className="h-4 w-4 text-primary-container" aria-hidden="true" />
                    </HStack>
                    <Heading size="2xl" className="mt-3">
                        {stats.totalStockAvailable} paket
                    </Heading>
                    <Text size="xs" muted className="mt-1">
                        Dari {stats.activeBoxesCount} varian paket aktif
                    </Text>
                </Card>

                <Card className="p-5 sm:p-5">
                    <HStack className="justify-between">
                        <Text size="xs" bold className="text-muted">
                            Transaksi Rescue
                        </Text>
                        <QrCode className="h-4 w-4 text-tertiary" aria-hidden="true" />
                    </HStack>
                    <Heading size="2xl" className="mt-3">
                        {stats.ordersCount}
                    </Heading>
                    <Text size="xs" muted className="mt-1">
                        {stats.pendingPickupCount} pesanan siap diambil di kasir
                    </Text>
                </Card>

                <Card className="p-5 sm:p-5">
                    <HStack className="justify-between">
                        <Text size="xs" bold className="text-muted">
                            Emisi CO2e Tercegah
                        </Text>
                        <Leaf className="h-4 w-4 text-secondary" aria-hidden="true" />
                    </HStack>
                    <Heading size="2xl" className="mt-3">
                        {stats.totalCo2SavedKg.toFixed(2)} kg
                    </Heading>
                    <Text size="xs" muted className="mt-1">
                        Total omzet lunas {formatRupiah(stats.totalRevenue)}
                    </Text>
                </Card>
            </section>

            {/* Operational Workspace */}
            <Box className="grid gap-6 lg:grid-cols-12">
                <VStack space="2xl" className="lg:col-span-7">
                    {/* QR Verify */}
                    <Card as="section">
                        <VStack space="lg">
                            <HStack space="md">
                                <Box className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-container text-primary">
                                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                                </Box>
                                <VStack>
                                    <Heading as="h2" size="lg">
                                        Verifikasi Pengambilan di Kasir
                                    </Heading>
                                    <Text size="xs" muted>
                                        Masukkan kode QR atau token pesanan dari aplikasi pembeli Food Hero
                                    </Text>
                                </VStack>
                            </HStack>

                            <form onSubmit={handleVerifySubmit} noValidate>
                                <FormControl isInvalid={Boolean(verifyForm.errors.qr_token)}>
                                    <FormControlLabel htmlFor="qr_token_input">
                                        <FormControlLabelText>Kode Token QR Pesanan</FormControlLabelText>
                                    </FormControlLabel>
                                    <Box className="flex flex-col gap-3 sm:flex-row">
                                        <Input className="flex-1">
                                            <QrCode
                                                className="h-4 w-4 shrink-0 text-muted"
                                                aria-hidden="true"
                                            />
                                            <InputField
                                                id="qr_token_input"
                                                type="text"
                                                embedded
                                                value={verifyForm.data.qr_token}
                                                onChange={(event) =>
                                                    verifyForm.setData('qr_token', event.target.value)
                                                }
                                                placeholder="Contoh: SSR-ORDER-0001"
                                                aria-invalid={Boolean(verifyForm.errors.qr_token)}
                                                aria-describedby={
                                                    verifyForm.errors.qr_token
                                                        ? 'qr_token_error'
                                                        : undefined
                                                }
                                                className="font-semibold placeholder:font-normal"
                                            />
                                        </Input>
                                        <Button
                                            type="submit"
                                            disabled={verifyForm.processing}
                                            className="rounded-xl"
                                        >
                                            {verifyForm.processing ? (
                                                <ButtonSpinner />
                                            ) : (
                                                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                            )}
                                            <ButtonText>
                                                {verifyForm.processing
                                                    ? 'Memverifikasi...'
                                                    : 'Verifikasi & Serahkan'}
                                            </ButtonText>
                                        </Button>
                                    </Box>

                                    {verifyForm.errors.qr_token && (
                                        <FormControlError id="qr_token_error">
                                            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                                            <FormControlErrorText>
                                                {verifyForm.errors.qr_token}
                                            </FormControlErrorText>
                                        </FormControlError>
                                    )}
                                </FormControl>
                            </form>
                        </VStack>
                    </Card>

                    {/* Recent Orders */}
                    <Card as="section">
                        <VStack space="lg">
                            <HStack className="justify-between">
                                <VStack>
                                    <Heading as="h2" size="md">
                                        Antrean Pesanan Terbaru
                                    </Heading>
                                    <Text size="xs" muted>
                                        Riwayat transaksi tercatat di database
                                    </Text>
                                </VStack>
                                <Link
                                    href="/analitik"
                                    className="text-xs font-bold text-primary hover:underline"
                                >
                                    Lihat Analitik
                                </Link>
                            </HStack>

                            {recentOrders.length === 0 ? (
                                <Box className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low p-6 text-center">
                                    <Text size="sm" bold>
                                        Belum ada transaksi pesanan masuk
                                    </Text>
                                    <Text size="xs" muted className="mt-1">
                                        Pesanan pembeli di aplikasi mobile akan tampil beserta token QR.
                                    </Text>
                                </Box>
                            ) : (
                                <Box className="overflow-x-auto">
                                    <Table>
                                        <TableHeader>
                                            <TableRow className="bg-transparent">
                                                <TableHead className="pl-0">Token QR</TableHead>
                                                <TableHead>Pembeli &amp; Paket</TableHead>
                                                <TableHead>Total</TableHead>
                                                <TableHead className="pr-0">Status</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {recentOrders.map((order) => {
                                                const badge = getOrderStatusBadge(order.order_status);
                                                return (
                                                    <TableRow key={order.id}>
                                                        <TableData className="pl-0 font-mono text-xs font-semibold">
                                                            {order.qr_token}
                                                        </TableData>
                                                        <TableData>
                                                            <Text size="sm" bold>
                                                                {order.box_title}
                                                            </Text>
                                                            <Text size="xs" muted>
                                                                {order.buyer_name}
                                                            </Text>
                                                        </TableData>
                                                        <TableData className="font-semibold">
                                                            {formatRupiah(order.total_paid)}
                                                        </TableData>
                                                        <TableData className="pr-0">
                                                            <span
                                                                className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
                                                            >
                                                                {badge.label}
                                                            </span>
                                                        </TableData>
                                                    </TableRow>
                                                );
                                            })}
                                        </TableBody>
                                    </Table>
                                </Box>
                            )}
                        </VStack>
                    </Card>
                </VStack>

                {/* Live Surplus Inventory */}
                <Box className="lg:col-span-5">
                    <Card as="section">
                        <VStack space="lg">
                            <HStack className="justify-between">
                                <VStack>
                                    <Heading as="h2" size="md">
                                        Stok Surplus Outlet
                                    </Heading>
                                    <Text size="xs" muted>
                                        Paket Surprise Box aktif
                                    </Text>
                                </VStack>
                                <Link
                                    href="/stok"
                                    className="text-xs font-bold text-primary hover:underline"
                                >
                                    Kelola Stok
                                </Link>
                            </HStack>

                            {!merchant || merchant.boxes.length === 0 ? (
                                <Box className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low p-6 text-center">
                                    <Text size="sm" bold>
                                        Belum ada Surprise Box terdaftar
                                    </Text>
                                    <Text size="xs" muted className="mt-1">
                                        Tambahkan paket surplus di menu Kelola Stok Surplus.
                                    </Text>
                                    <Link
                                        href="/stok"
                                        className="mt-4 inline-flex min-h-[40px] items-center rounded-full bg-primary-container px-4 py-2 text-xs font-semibold text-on-primary hover:bg-primary"
                                    >
                                        Tambah Paket Surplus
                                    </Link>
                                </Box>
                            ) : (
                                <VStack space="md">
                                    {merchant.boxes.map((box, idx) => {
                                        const discountPercent = Math.round(
                                            ((box.original_price - box.discount_price) /
                                                Math.max(1, box.original_price)) *
                                                100,
                                        );
                                        const isLowStock =
                                            box.stock_available > 0 && box.stock_available <= 2;

                                        return (
                                            <VStack key={box.id} space="sm">
                                                {idx > 0 && <Divider />}
                                                <HStack className="items-start justify-between gap-2 pt-1">
                                                    <Text size="sm" bold>
                                                        {box.title}
                                                    </Text>
                                                    <Badge
                                                        variant={
                                                            box.stock_available === 0
                                                                ? 'destructive'
                                                                : isLowStock
                                                                  ? 'warning'
                                                                  : 'success'
                                                        }
                                                    >
                                                        <BadgeText>Tersisa {box.stock_available}</BadgeText>
                                                    </Badge>
                                                </HStack>
                                                <HStack className="justify-between text-xs">
                                                    <HStack space="sm">
                                                        <Text size="xs" bold className="text-primary">
                                                            {formatRupiah(box.discount_price)}
                                                        </Text>
                                                        <Text
                                                            size="xs"
                                                            muted
                                                            className="line-through"
                                                        >
                                                            {formatRupiah(box.original_price)}
                                                        </Text>
                                                    </HStack>
                                                    <Text size="xs" muted className="font-semibold">
                                                        Hemat {discountPercent}%
                                                    </Text>
                                                </HStack>
                                            </VStack>
                                        );
                                    })}
                                </VStack>
                            )}
                        </VStack>
                    </Card>
                </Box>
            </Box>

            {/* Active Delivery Monitor */}
            <Card as="section">
                <VStack space="lg">
                    <HStack className="flex-wrap justify-between gap-2">
                        <VStack>
                            <Heading as="h2" size="md">
                                Monitor Pengantaran Live (Leaflet 3D)
                            </Heading>
                            <Text size="xs" muted>
                                Posisi outlet, kurir 3D, dan titik penerima secara langsung
                            </Text>
                        </VStack>
                        <Badge variant="muted" className="px-3 py-1 font-bold">
                            <BadgeText>{activeDeliveries.length} Pengantaran Aktif</BadgeText>
                        </Badge>
                    </HStack>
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
                </VStack>
            </Card>
        </PortalLayout>
    );
}
