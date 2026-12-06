import { Link, router, useForm } from '@inertiajs/react';
import {
    AlertCircle,
    BarChart3,
    CheckCircle2,
    Leaf,
    Package,
    QrCode,
    ScanLine,
    ShieldCheck,
    TrendingUp,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import DeliveryMap, { type ActiveDeliveryMapItem } from '@/Components/DeliveryMap';
import QrScannerModal from '@/Components/QrScannerModal';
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
    Progress,
    ProgressFilledTrack,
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
    getOrderStatusBadge,
} from '@/lib/format';
import type {
    DashboardMerchantSummary,
    RecentOrderRow,
    RevenueChartPoint,
    TopProductRow,
} from '@/types/portal';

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
    revenueChart?: RevenueChartPoint[];
    topProducts?: TopProductRow[];
}

function formatCompactRupiah(amount: number): string {
    if (amount <= 0) {
        return 'Rp 0';
    }
    if (amount >= 1_000_000) {
        return `Rp ${(amount / 1_000_000).toFixed(1).replace(/\.0$/, '')}jt`;
    }
    if (amount >= 1_000) {
        return `Rp ${Math.round(amount / 1_000)}rb`;
    }
    return formatRupiah(amount);
}

export default function Dashboard({
    stats,
    merchant,
    recentOrders,
    activeDeliveries = [],
    revenueChart = [],
    topProducts = [],
}: DashboardProps) {
    const [togglingMerchant, setTogglingMerchant] = useState(false);
    const [scannerOpen, setScannerOpen] = useState(false);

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

    const submitTokenVerification = (tokenValue: string) => {
        const cleaned = tokenValue.trim();
        if (!cleaned || verifyForm.processing) {
            return;
        }
        verifyForm.setData('qr_token', cleaned);
        verifyForm.transform(() => ({ qr_token: cleaned }));
        verifyForm.post('/pickup/verify', {
            preserveScroll: true,
            onSuccess: () => verifyForm.reset('qr_token'),
            onFinish: () => verifyForm.transform((data) => data),
        });
    };

    const handleVerifySubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        verifyForm.post('/pickup/verify', {
            preserveScroll: true,
            onSuccess: () => verifyForm.reset('qr_token'),
        });
    };

    const sevenDayRevenue = revenueChart.reduce((sum, point) => sum + point.revenue, 0);
    const maxDailyRevenue = Math.max(1, ...revenueChart.map((point) => point.revenue));
    const maxProductSold = Math.max(1, ...topProducts.map((item) => item.sold_count));

    return (
        <PortalLayout
            title="Ringkasan Toko"
            sectionLabel="SisaRasa Portal"
            merchantActive={merchant?.is_active}
        >
            <Box className="flex flex-col gap-6 lg:h-[calc(100dvh-1rem)]">
            {/* Outlet Header */}
            <Card as="section" className='bg-transparent border-none sm:p-0'>
                <Box className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                    <VStack space="sm">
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

            {/* Primary Operational Workspace: Left (Metrics + Market Stock) & Right (Verify + Recent Orders) */}
            <Box className="grid gap-6 lg:min-h-0 lg:flex-[3] lg:grid-cols-12 lg:grid-rows-1">
                {/* Left Column */}
                <VStack space="2xl" className="h-full lg:col-span-6 lg:min-h-0">
                    <section
                        aria-label="Ringkasan metrik operasional"
                        className="grid gap-4 sm:grid-cols-2"
                    >
                        <Card className="p-5 sm:p-5">
                            <HStack className="justify-between">
                                <Text size="xs" bold className="text-muted">
                                    Stok Produk
                                </Text>
                                <Package
                                    className="h-4 w-4 text-primary-container"
                                    aria-hidden="true"
                                />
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
                                    Emisi CO2 Tercegah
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

                    {/* Stok Surplus Market */}
                    <Card as="section" className="lg:min-h-0 lg:flex-1 lg:overflow-hidden">
                        <VStack space="lg" className="lg:h-full lg:min-h-0">
                            <HStack className="justify-between">
                                <VStack>
                                    <Heading as="h2" size="md">
                                        Stok Surplus Market
                                    </Heading>
                                    <Text size="xs" muted>
                                        Paket Surprise Box aktif di market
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
                                <VStack space="md" className="lg:min-h-0 lg:flex-1 scroll-thin lg:overflow-y-auto lg:pr-1">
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
                                                        <BadgeText>
                                                            Tersisa {box.stock_available}
                                                        </BadgeText>
                                                    </Badge>
                                                </HStack>
                                                <HStack className="justify-between text-xs">
                                                    <HStack space="sm">
                                                        <Text
                                                            size="xs"
                                                            bold
                                                            className="text-primary"
                                                        >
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
                </VStack>

                {/* Right Column */}
                <VStack space="2xl" className="h-full lg:col-span-6 lg:min-h-0">
                    {/* QR Verify */}
                    <Card as="section">
                        <VStack space="lg">
                            <HStack className="flex-wrap justify-between gap-3">
                                <HStack space="md">
                                    <Box className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-container text-primary">
                                        <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                                    </Box>
                                    <VStack>
                                        <Heading as="h2" size="lg">
                                            Verifikasi Pengambilan di Kasir
                                        </Heading>
                                        <Text size="xs" muted>
                                            Scan QR Code atau masukkan kode token pesanan pembeli Food Hero
                                        </Text>
                                    </VStack>
                                </HStack>

                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={verifyForm.processing}
                                    onClick={() => setScannerOpen(true)}
                                    className="rounded-xl"
                                >
                                    <ScanLine
                                        className="h-4 w-4 text-primary"
                                        aria-hidden="true"
                                    />
                                    <ButtonText>Scan QR</ButtonText>
                                </Button>
                            </HStack>

                            <form onSubmit={handleVerifySubmit} noValidate>
                                <FormControl isInvalid={Boolean(verifyForm.errors.qr_token)}>
                                    <FormControlLabel htmlFor="qr_token_input">
                                        <FormControlLabelText>
                                            Kode Token QR Pesanan
                                        </FormControlLabelText>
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
                                                    verifyForm.setData(
                                                        'qr_token',
                                                        event.target.value,
                                                    )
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
                                                <CheckCircle2
                                                    className="h-4 w-4"
                                                    aria-hidden="true"
                                                />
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
                                            <AlertCircle
                                                className="h-4 w-4 shrink-0"
                                                aria-hidden="true"
                                            />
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
                    <Card as="section" className="lg:min-h-0 lg:flex-1 lg:overflow-hidden">
                        <VStack space="lg" className="lg:h-full lg:min-h-0">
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
                                <Box className="overflow-x-auto lg:min-h-0 lg:flex-1 scroll-thin lg:overflow-y-auto">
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
                                                const badge = getOrderStatusBadge(
                                                    order.order_status,
                                                );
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
            </Box>

            {/* Revenue Chart (Left) & Top Products (Right) */}
            <Box className="grid gap-6 lg:min-h-0 lg:flex-[2] lg:grid-cols-12 lg:grid-rows-1">
                {/* Grafik Pendapatan */}
                <Card as="section" className="lg:min-h-0 lg:overflow-hidden lg:col-span-8">
                    <VStack space="lg" className="lg:h-full lg:min-h-0">
                        <HStack className="flex-wrap items-start justify-between gap-2">
                            <VStack>
                                <HStack space="sm">
                                    <BarChart3
                                        className="h-4 w-4 text-primary"
                                        aria-hidden="true"
                                    />
                                    <Heading as="h2" size="md">
                                        Grafik Pendapatan (7 Hari Terakhir)
                                    </Heading>
                                </HStack>
                                <Text size="xs" muted>
                                    Pendapatan pesanan lunas per hari
                                </Text>
                            </VStack>
                            <VStack className="items-end">
                                <Text size="xs" className="font-medium text-muted">
                                    Total 7 Hari
                                </Text>
                                <Heading size="md" className="text-primary">
                                    {formatRupiah(sevenDayRevenue)}
                                </Heading>
                            </VStack>
                        </HStack>

                        {revenueChart.length === 0 ? (
                            <Box className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low p-6 text-center">
                                <Text size="sm" bold>
                                    Data grafik belum tersedia
                                </Text>
                            </Box>
                        ) : (
                            <VStack space="sm" className="lg:min-h-0 lg:flex-1 scroll-thin lg:overflow-y-auto">
                                <Box
                                    role="img"
                                    aria-label={`Grafik pendapatan 7 hari terakhir dengan total ${formatRupiah(sevenDayRevenue)}`}
                                    className="grid grid-cols-7 items-end gap-2 pt-2 sm:gap-3"
                                >
                                    {revenueChart.map((point) => {
                                        const heightPct =
                                            point.revenue > 0
                                                ? Math.max(
                                                      12,
                                                      Math.round(
                                                          (point.revenue / maxDailyRevenue) * 100,
                                                      ),
                                                  )
                                                : 0;
                                        return (
                                            <VStack
                                                key={point.date}
                                                space="xs"
                                                className="items-center"
                                                title={`${point.short_date}: ${formatRupiah(point.revenue)} (${point.orders_count} pesanan)`}
                                            >
                                                <Text
                                                    size="2xs"
                                                    bold
                                                    className={
                                                        point.revenue > 0
                                                            ? 'text-primary'
                                                            : 'text-muted'
                                                    }
                                                >
                                                    {point.revenue > 0
                                                        ? formatCompactRupiah(point.revenue)
                                                        : '-'}
                                                </Text>
                                                <Box className="flex h-36 w-full items-end rounded-xl bg-surface-container-low p-1">
                                                    <Box
                                                        className={`w-full rounded-lg transition-all ${
                                                            point.revenue > 0
                                                                ? 'bg-primary-container'
                                                                : 'h-1 bg-outline-variant/60'
                                                        }`}
                                                        style={
                                                            point.revenue > 0
                                                                ? { height: `${heightPct}%` }
                                                                : undefined
                                                        }
                                                    />
                                                </Box>
                                                <VStack className="items-center">
                                                    <Text size="xs" bold>
                                                        {point.day_label}
                                                    </Text>
                                                    <Text size="2xs" muted>
                                                        {point.short_date}
                                                    </Text>
                                                </VStack>
                                            </VStack>
                                        );
                                    })}
                                </Box>

                                {sevenDayRevenue === 0 && (
                                    <Text size="xs" muted className="pt-1 text-center">
                                        Belum ada transaksi lunas pada 7 hari terakhir.
                                    </Text>
                                )}
                            </VStack>
                        )}
                    </VStack>
                </Card>

                {/* Top Produk */}
                <Card as="section" className="lg:min-h-0 lg:overflow-hidden lg:col-span-4">
                    <VStack space="lg" className="lg:h-full lg:min-h-0">
                        <HStack className="justify-between">
                            <VStack>
                                <HStack space="sm">
                                    <TrendingUp
                                        className="h-4 w-4 text-secondary"
                                        aria-hidden="true"
                                    />
                                    <Heading as="h2" size="md">
                                        Top Produk
                                    </Heading>
                                </HStack>
                                <Text size="xs" muted>
                                    Peringkat penjualan Surprise Box tertinggi
                                </Text>
                            </VStack>
                            <Link
                                href="/stok"
                                className="text-xs font-bold text-primary hover:underline"
                            >
                                Kelola Produk
                            </Link>
                        </HStack>

                        {topProducts.length === 0 ? (
                            <Box className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low p-6 text-center">
                                <Text size="sm" bold>
                                    Belum ada produk terdaftar
                                </Text>
                                <Text size="xs" muted className="mt-1">
                                    Tambahkan produk di menu Kelola Stok Surplus untuk memantau performa penjualan.
                                </Text>
                            </Box>
                        ) : (
                            <VStack space="md" className="lg:min-h-0 lg:flex-1 scroll-thin lg:overflow-y-auto lg:pr-1">
                                {topProducts.map((product, index) => {
                                    const sharePct =
                                        product.sold_count > 0
                                            ? Math.round(
                                                  (product.sold_count / maxProductSold) * 100,
                                              )
                                            : 0;
                                    return (
                                        <VStack key={product.id} space="xs">
                                            {index > 0 && <Divider className="mb-1" />}
                                            <HStack className="items-center justify-between gap-2">
                                                <HStack space="sm" className="min-w-0 flex-1">
                                                    <Box className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-container text-xs font-bold text-primary">
                                                        {index + 1}
                                                    </Box>
                                                    <Text size="sm" bold isTruncated>
                                                        {product.title}
                                                    </Text>
                                                </HStack>
                                                <Badge
                                                    variant={
                                                        product.sold_count > 0 ? 'success' : 'muted'
                                                    }
                                                >
                                                    <BadgeText>
                                                        {product.sold_count} terjual
                                                    </BadgeText>
                                                </Badge>
                                            </HStack>

                                            <Progress
                                                value={sharePct}
                                                size="sm"
                                                aria-label={`Proporsi penjualan ${product.title}`}
                                            >
                                                <ProgressFilledTrack tone="primary" />
                                            </Progress>

                                            <HStack className="justify-between text-xs">
                                                <Text size="xs" muted>
                                                    Pendapatan:{' '}
                                                    <Text
                                                        as="span"
                                                        size="xs"
                                                        bold
                                                        className="text-on-surface"
                                                    >
                                                        {formatRupiah(product.revenue)}
                                                    </Text>
                                                </Text>
                                                <Text size="xs" muted>
                                                    Sisa stok: {product.stock_available}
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

            <QrScannerModal
                isOpen={scannerOpen}
                onClose={() => setScannerOpen(false)}
                onDetected={submitTokenVerification}
            />
        </PortalLayout>
    );
}
