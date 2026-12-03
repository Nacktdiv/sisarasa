import {
    CheckCircle2,
    Download,
    Leaf,
    Package,
    ShieldAlert,
    Store,
} from 'lucide-react';
import {
    Badge,
    BadgeText,
    Box,
    buttonStyle,
    Card,
    Divider,
    Heading,
    HStack,
    Progress,
    ProgressFilledTrack,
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

    const halalRows: {
        label: string;
        count: number;
        tone: 'secondary' | 'tertiary' | 'destructive';
    }[] = [
        {
            label: 'Verified Halal (MUI/BPJPH)',
            count: halalBreakdown.verified_mui,
            tone: 'secondary',
        },
        {
            label: 'Muslim-Friendly (Self-Declare)',
            count: halalBreakdown.self_declare,
            tone: 'tertiary',
        },
        {
            label: 'Non-Halal',
            count: halalBreakdown.non_halal,
            tone: 'destructive',
        },
    ];

    return (
        <PortalLayout title="Analitik & Klaim" sectionLabel="Super Admin">
            {/* Header & CSV Export */}
            <Card
                as="section"
                variant="subtle"
                className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
            >
                <VStack space="xs">
                    <Heading as="h1" size="2xl">
                        Analitik Dampak &amp; Klaim Kualitas
                    </Heading>
                    <Text size="sm" muted>
                        Ringkasan metrik penyelamatan pangan dan tinjauan klaim kualitas pembeli.
                    </Text>
                </VStack>

                <a
                    href="/analitik/export"
                    className={buttonStyle({ variant: 'default', size: 'default', class: 'shrink-0' })}
                >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>Ekspor Rekap CSV</span>
                </a>
            </Card>

            {/* Impact Metrics */}
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="p-5 sm:p-5">
                    <HStack className="justify-between">
                        <Text size="xs" bold className="text-muted">
                            Total Emisi Tercegah
                        </Text>
                        <Leaf className="h-4 w-4 text-secondary" aria-hidden="true" />
                    </HStack>
                    <Heading size="2xl" className="mt-3 text-secondary">
                        {metrics.totalCo2SavedKg.toFixed(2)} kg
                    </Heading>
                    <Text size="xs" muted className="mt-1">
                        Akumulasi CO2e seluruh pengguna
                    </Text>
                </Card>

                <Card className="p-5 sm:p-5">
                    <HStack className="justify-between">
                        <Text size="xs" bold className="text-muted">
                            Penghematan Pembeli
                        </Text>
                        <Package className="h-4 w-4 text-primary" aria-hidden="true" />
                    </HStack>
                    <Heading size="2xl" className="mt-3">
                        {formatRupiah(metrics.totalMoneySaved)}
                    </Heading>
                    <Text size="xs" muted className="mt-1">
                        Dari harga normal ke harga rescue
                    </Text>
                </Card>

                <Card className="p-5 sm:p-5">
                    <HStack className="justify-between">
                        <Text size="xs" bold className="text-muted">
                            Pesanan Terambil
                        </Text>
                        <CheckCircle2 className="h-4 w-4 text-secondary" aria-hidden="true" />
                    </HStack>
                    <Heading size="2xl" className="mt-3">
                        {metrics.pickedUpOrders} / {metrics.totalOrders}
                    </Heading>
                    <Text size="xs" muted className="mt-1">
                        Omzet lunas {formatRupiah(metrics.totalRevenue)}
                    </Text>
                </Card>

                <Card className="p-5 sm:p-5">
                    <HStack className="justify-between">
                        <Text size="xs" bold className="text-muted">
                            Jaringan Mitra
                        </Text>
                        <Store className="h-4 w-4 text-primary-container" aria-hidden="true" />
                    </HStack>
                    <Heading size="2xl" className="mt-3">
                        {metrics.activeMerchants} / {metrics.totalMerchants}
                    </Heading>
                    <Text size="xs" muted className="mt-1">
                        {metrics.totalStockAvailable} box tersedia ({metrics.totalBoxes} varian)
                    </Text>
                </Card>
            </section>

            {/* Halal Distribution + Quality Claims */}
            <Box className="grid gap-6 lg:grid-cols-12">
                <Card as="section" className="lg:col-span-4">
                    <VStack space="xs">
                        <Heading as="h2" size="md">
                            Sebaran Status Halal
                        </Heading>
                        <Text size="xs" muted>
                            Proporsi outlet berdasarkan sertifikasi
                        </Text>
                    </VStack>

                    <VStack space="lg" className="mt-5">
                        {halalRows.map((row) => {
                            const widthPct = Math.round((row.count / totalHalalClassified) * 100);
                            return (
                                <VStack key={row.label} space="xs">
                                    <HStack className="justify-between text-xs font-semibold">
                                        <Text size="xs" bold>
                                            {row.label}
                                        </Text>
                                        <Text size="xs" className="text-muted">
                                            {row.count} ({widthPct}%)
                                        </Text>
                                    </HStack>
                                    <Progress value={widthPct} size="md" aria-label={row.label}>
                                        <ProgressFilledTrack tone={row.tone} />
                                    </Progress>
                                </VStack>
                            );
                        })}
                    </VStack>
                </Card>

                <Card as="section" className="lg:col-span-8">
                    <VStack space="lg">
                        <HStack className="justify-between gap-3">
                            <VStack space="xs">
                                <Heading as="h2" size="md">
                                    Antrean Klaim Kualitas
                                </Heading>
                                <Text size="xs" muted>
                                    Pantauan bukti foto &amp; hasil evaluasi AI pembeli
                                </Text>
                            </VStack>
                            <Badge variant="muted" className="px-3 py-1 font-bold">
                                <BadgeText>{claims.length} Klaim</BadgeText>
                            </Badge>
                        </HStack>

                        {claims.length === 0 ? (
                            <Box className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low p-8 text-center">
                                <ShieldAlert className="mx-auto h-7 w-7 text-muted" aria-hidden="true" />
                                <Text size="sm" bold className="mt-2">
                                    Belum ada klaim kualitas makanan
                                </Text>
                                <Text size="xs" muted className="mt-1">
                                    Klaim foto dan evaluasi Gemini Vision AI pembeli akan tampil di sini.
                                </Text>
                            </Box>
                        ) : (
                            <VStack space="md">
                                {claims.map((claim, idx) => {
                                    const badge = getClaimStatusBadge(claim.claim_status);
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
                                                            aria-label={`Buka foto bukti klaim ${claim.qr_token}`}
                                                            className="block h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-outline-variant bg-surface-container"
                                                        >
                                                            <img
                                                                src={safePhotoUrl}
                                                                alt={`Bukti klaim kualitas ${claim.qr_token}`}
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
                                                        </HStack>
                                                        <Text size="sm" bold>
                                                            {claim.box_title} ({claim.store_name})
                                                        </Text>
                                                        <Text size="xs" muted>
                                                            Pelapor: {claim.buyer_name}
                                                        </Text>
                                                        {claim.ai_verdict_json && (
                                                            <Text
                                                                size="xs"
                                                                className="font-medium text-primary"
                                                            >
                                                                Evaluasi AI:{' '}
                                                                {typeof claim.ai_verdict_json.summary ===
                                                                'string'
                                                                    ? claim.ai_verdict_json.summary
                                                                    : JSON.stringify(
                                                                          claim.ai_verdict_json,
                                                                      )}
                                                            </Text>
                                                        )}
                                                    </VStack>
                                                </Box>

                                                <Badge variant="outline" className="self-start sm:self-center">
                                                    <BadgeText>Keputusan Mitra Outlet</BadgeText>
                                                </Badge>
                                            </Box>
                                        </VStack>
                                    );
                                })}
                            </VStack>
                        )}
                    </VStack>
                </Card>
            </Box>

            {/* Read-Only Monitoring of Interactions */}
            <Card as="section">
                <VStack space="lg">
                    <HStack className="flex-wrap justify-between gap-2">
                        <VStack space="xs">
                            <Heading as="h2" size="md">
                                Pantauan Interaksi Pembeli, Driver &amp; Mitra (Read-Only)
                            </Heading>
                            <Text size="xs" muted>
                                Rekam jejak transaksi dan pengantaran aktif tanpa intervensi Admin.
                            </Text>
                        </VStack>
                        <Badge variant="muted" className="px-3 py-1 font-bold">
                            <BadgeText>{interactions.length} Transaksi</BadgeText>
                        </Badge>
                    </HStack>

                    {interactions.length === 0 ? (
                        <Text size="sm" muted>
                            Belum ada interaksi pesanan yang tercatat.
                        </Text>
                    ) : (
                        <Box className="overflow-x-auto">
                            <Table className="text-xs">
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Token</TableHead>
                                        <TableHead>Pembeli</TableHead>
                                        <TableHead>Mitra &amp; Paket</TableHead>
                                        <TableHead>Driver</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="text-right">Nilai</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {interactions.map((row) => (
                                        <TableRow key={row.id}>
                                            <TableData className="font-mono text-xs font-bold text-primary">
                                                {row.qr_token}
                                            </TableData>
                                            <TableData className="text-xs font-semibold">
                                                {row.buyer_name}
                                            </TableData>
                                            <TableData className="text-xs">
                                                <Text size="xs" bold>
                                                    {row.store_name}
                                                </Text>
                                                <Text size="xs" muted>
                                                    {row.box_title}
                                                </Text>
                                            </TableData>
                                            <TableData className="text-xs text-on-surface-variant">
                                                {row.fulfillment_type === 'delivery'
                                                    ? row.driver_name ?? 'Menunggu Driver'
                                                    : 'Self Pick-Up'}
                                            </TableData>
                                            <TableData className="text-xs">
                                                <Badge variant="muted">
                                                    <BadgeText>{row.lifecycle_status}</BadgeText>
                                                </Badge>
                                            </TableData>
                                            <TableData className="text-right text-xs font-bold">
                                                {formatRupiah(row.total_paid)}
                                            </TableData>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </Box>
                    )}
                </VStack>
            </Card>
        </PortalLayout>
    );
}
