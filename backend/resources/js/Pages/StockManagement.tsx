import { router, useForm } from '@inertiajs/react';
import {
    AlertCircle,
    Camera,
    CheckCircle2,
    Clock,
    Minus,
    Package,
    Pencil,
    Plus,
    Search,
    Sparkles,
    Trash2,
    X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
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
    Modal,
    ModalBackdrop,
    ModalBody,
    ModalCloseButton,
    ModalContent,
    ModalFooter,
    ModalHeader,
    Progress,
    ProgressFilledTrack,
    Select,
    Switch,
    Text,
    Textarea,
    VStack,
} from '@/Components/ui';
import PortalLayout from '@/Layouts/PortalLayout';
import { formatRupiah, getDiscountPercent } from '@/lib/format';
import type { SampleAnalysisResult, StockBoxRow } from '@/types/portal';

interface MerchantOption {
    id: number;
    store_name: string;
}

interface StockManagementProps {
    boxes: StockBoxRow[];
    merchants: MerchantOption[];
    storageConditions: Record<string, string>;
    orderDayOptions?: Record<string, string>;
}

const DEFAULT_ORDER_DAY_OPTIONS: Record<string, string> = {
    '1': 'Sen',
    '2': 'Sel',
    '3': 'Rab',
    '4': 'Kam',
    '5': 'Jum',
    '6': 'Sab',
    '7': 'Min',
};

interface OrderScheduleFieldsProps {
    idPrefix: string;
    dayOptions: Record<string, string>;
    days: number[];
    startTime: string;
    endTime: string;
    onDaysChange: (days: number[]) => void;
    onStartTimeChange: (value: string) => void;
    onEndTimeChange: (value: string) => void;
    error?: string;
}

function OrderScheduleFields({
    idPrefix,
    dayOptions,
    days,
    startTime,
    endTime,
    onDaysChange,
    onStartTimeChange,
    onEndTimeChange,
    error,
}: OrderScheduleFieldsProps) {
    const entries = Object.entries(dayOptions);

    const toggleDay = (dayNum: number) => {
        if (days.includes(dayNum)) {
            onDaysChange(days.filter((item) => item !== dayNum));
        } else {
            onDaysChange([...days, dayNum].sort((a, b) => a - b));
        }
    };

    return (
        <Card variant="subtle" size="sm">
            <VStack space="md">
                <Box className="flex flex-wrap items-center justify-between gap-2">
                    <VStack>
                        <Text size="xs" bold>
                            Jadwal Penerimaan Pesanan (Opsional)
                        </Text>
                        <Text size="xs" muted>
                            Kosongkan jika produk boleh dipesan kapan saja.
                        </Text>
                    </VStack>
                    <HStack space="xs" className="flex-wrap">
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => onDaysChange([])}
                            className="min-h-[32px] px-2.5 text-[11px]"
                        >
                            <ButtonText>Setiap Hari</ButtonText>
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => onDaysChange([1, 2, 3, 4, 5])}
                            className="min-h-[32px] px-2.5 text-[11px]"
                        >
                            <ButtonText>Sen–Jum</ButtonText>
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => onDaysChange([6, 7])}
                            className="min-h-[32px] px-2.5 text-[11px]"
                        >
                            <ButtonText>Sab–Min</ButtonText>
                        </Button>
                        {(startTime || endTime) && (
                            <Button
                                type="button"
                                size="sm"
                                variant="link"
                                onClick={() => {
                                    onStartTimeChange('');
                                    onEndTimeChange('');
                                }}
                                className="min-h-[32px] px-2 text-[11px]"
                            >
                                <ButtonText>Bebas Jam</ButtonText>
                            </Button>
                        )}
                    </HStack>
                </Box>

                <HStack space="xs" className="flex-wrap" role="group" aria-label="Pilih hari terima pesanan">
                    {entries.map(([key, label]) => {
                        const dayNum = Number(key);
                        const selected = days.includes(dayNum);
                        return (
                            <Button
                                key={key}
                                type="button"
                                size="sm"
                                variant={selected ? 'default' : 'outline'}
                                aria-pressed={selected}
                                onClick={() => toggleDay(dayNum)}
                                className="min-h-[38px] min-w-[44px] rounded-xl px-2.5"
                            >
                                <ButtonText>{label}</ButtonText>
                            </Button>
                        );
                    })}
                </HStack>

                <Box className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <FormControl>
                        <FormControlLabel htmlFor={`${idPrefix}-order-start`}>
                            <FormControlLabelText>Jam Mulai Terima</FormControlLabelText>
                        </FormControlLabel>
                        <InputField
                            id={`${idPrefix}-order-start`}
                            type="time"
                            value={startTime}
                            onChange={(event) => onStartTimeChange(event.target.value)}
                            className="bg-surface-container-lowest"
                        />
                    </FormControl>
                    <FormControl>
                        <FormControlLabel htmlFor={`${idPrefix}-order-end`}>
                            <FormControlLabelText>Jam Tutup Terima</FormControlLabelText>
                        </FormControlLabel>
                        <InputField
                            id={`${idPrefix}-order-end`}
                            type="time"
                            value={endTime}
                            onChange={(event) => onEndTimeChange(event.target.value)}
                            className="bg-surface-container-lowest"
                        />
                    </FormControl>
                </Box>

                {error && (
                    <p role="alert" className="flex items-center gap-1.5 text-xs font-semibold text-error">
                        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{error}</span>
                    </p>
                )}
            </VStack>
        </Card>
    );
}

function defaultProducedAtInput(): string {
    const d = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const MAX_SAMPLE_DIMENSION = 1600;
const TARGET_SAMPLE_MAX_BYTES = 900 * 1024;

async function loadImageSource(
    file: File,
): Promise<{ source: CanvasImageSource; width: number; height: number; cleanup: () => void }> {
    if (typeof createImageBitmap === 'function') {
        try {
            const bitmap = await createImageBitmap(file);
            return {
                source: bitmap,
                width: bitmap.width,
                height: bitmap.height,
                cleanup: () => bitmap.close(),
            };
        } catch {
            // Fall back to <img> element decoding when createImageBitmap rejects mobile camera files.
        }
    }

    const objectUrl = URL.createObjectURL(file);
    try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => reject(new Error('Failed to decode image'));
            el.src = objectUrl;
        });
        return {
            source: img,
            width: img.naturalWidth,
            height: img.naturalHeight,
            cleanup: () => URL.revokeObjectURL(objectUrl),
        };
    } catch (error) {
        URL.revokeObjectURL(objectUrl);
        throw error;
    }
}

/**
 * Downscales and JPEG-compresses oversized mobile camera photos before upload
 * so PHP/proxy body limits and slow cellular connections don't drop the request.
 */
async function compressSampleImage(file: File): Promise<File> {
    const looksLikeImage =
        file.type.startsWith('image/') ||
        /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(file.name);
    if (!looksLikeImage || file.size <= TARGET_SAMPLE_MAX_BYTES) {
        return file;
    }

    try {
        const decoded = await loadImageSource(file);
        try {
            const scale = Math.min(
                1,
                MAX_SAMPLE_DIMENSION / Math.max(decoded.width, decoded.height),
            );
            const width = Math.max(1, Math.round(decoded.width * scale));
            const height = Math.max(1, Math.round(decoded.height * scale));

            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
                return file;
            }
            ctx.drawImage(decoded.source, 0, 0, width, height);

            const blob = await new Promise<Blob | null>((resolve) =>
                canvas.toBlob(resolve, 'image/jpeg', 0.8),
            );
            if (!blob || blob.size >= file.size) {
                return file;
            }

            const baseName = file.name.replace(/\.[^.]+$/, '') || 'sample';
            return new File([blob], `${baseName}.jpg`, {
                type: 'image/jpeg',
                lastModified: Date.now(),
            });
        } finally {
            decoded.cleanup();
        }
    } catch {
        return file;
    }
}

export default function StockManagement({
    boxes,
    merchants,
    storageConditions = {},
    orderDayOptions = DEFAULT_ORDER_DAY_OPTIONS,
}: StockManagementProps) {
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
    const [busyBoxId, setBusyBoxId] = useState<number | null>(null);
    const [modalOpen, setModalOpen] = useState(false);
    const [editingBox, setEditingBox] = useState<StockBoxRow | null>(null);

    const [sampleFile, setSampleFile] = useState<File | null>(null);
    const [samplePreview, setSamplePreview] = useState<string | null>(null);
    const [analyzingSample, setAnalyzingSample] = useState(false);
    const [sampleError, setSampleError] = useState<string | null>(null);
    const [analysisResult, setAnalysisResult] = useState<SampleAnalysisResult | null>(null);

    const storageOptions = useMemo(() => Object.entries(storageConditions), [storageConditions]);

    const createForm = useForm({
        merchant_id: merchants[0]?.id ? String(merchants[0].id) : '',
        title: '',
        description: '',
        produced_at: defaultProducedAtInput(),
        storage_condition: Object.keys(storageConditions)[3] ?? 'closed_room_temp',
        storage_detail: '',
        order_start_time: '',
        order_end_time: '',
        order_days: [] as number[],
        sample_photo_url: '',
        edibility_status: 'edible',
        quality_score: '',
        ai_price_min: '',
        ai_price_max: '',
        ai_summary: '',
        original_price: '45000',
        discount_price: '18000',
        stock_available: '4',
        is_active: true,
    });

    const editForm = useForm({
        title: '',
        description: '',
        original_price: '',
        discount_price: '',
        stock_available: '',
        is_active: true,
        order_start_time: '',
        order_end_time: '',
        order_days: [] as number[],
    });

    useEffect(() => {
        return () => {
            if (samplePreview) {
                URL.revokeObjectURL(samplePreview);
            }
        };
    }, [samplePreview]);

    const filteredBoxes = useMemo(() => {
        const needle = searchQuery.trim().toLowerCase();
        return boxes.filter((box) => {
            if (statusFilter === 'active' && !box.is_active) {
                return false;
            }
            if (statusFilter === 'inactive' && box.is_active) {
                return false;
            }
            if (!needle) {
                return true;
            }
            return (
                box.title.toLowerCase().includes(needle) ||
                box.merchant_name.toLowerCase().includes(needle)
            );
        });
    }, [boxes, searchQuery, statusFilter]);

    const totalActiveStock = useMemo(
        () =>
            boxes
                .filter((box) => box.is_active)
                .reduce((sum, box) => sum + box.stock_available, 0),
        [boxes],
    );

    const handleAdjustStock = (boxId: number, delta: number) => {
        setBusyBoxId(boxId);
        router.patch(
            `/stok/${boxId}`,
            { stock_delta: delta },
            {
                preserveScroll: true,
                onFinish: () => setBusyBoxId(null),
            },
        );
    };

    const handleToggleActive = (boxId: number) => {
        setBusyBoxId(boxId);
        router.patch(
            `/stok/${boxId}`,
            { toggle_active: true },
            {
                preserveScroll: true,
                onFinish: () => setBusyBoxId(null),
            },
        );
    };

    const handleDeleteBox = (box: StockBoxRow) => {
        setBusyBoxId(box.id);
        router.delete(`/stok/${box.id}`, {
            preserveScroll: true,
            onFinish: () => setBusyBoxId(null),
        });
    };

    const handleSampleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0] ?? null;
        setSampleFile(file);
        setAnalysisResult(null);
        setSampleError(null);
        if (samplePreview) {
            URL.revokeObjectURL(samplePreview);
        }
        setSamplePreview(file ? URL.createObjectURL(file) : null);
        createForm.setData((prev) => ({
            ...prev,
            sample_photo_url: '',
            quality_score: '',
            ai_price_min: '',
            ai_price_max: '',
            ai_summary: '',
        }));
    };

    const handleAnalyzeSample = async () => {
        if (!sampleFile) {
            setSampleError('Ambil atau unggah foto sampel makanan terlebih dahulu.');
            return;
        }
        if (!createForm.data.produced_at) {
            setSampleError('Isi tanggal & jam pembuatan makanan terlebih dahulu.');
            return;
        }
        if (!createForm.data.storage_condition) {
            setSampleError('Pilih kondisi tempat penyimpanan makanan.');
            return;
        }
        const csrfToken =
            document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';

        setAnalyzingSample(true);
        setSampleError(null);
        try {
            const payload = new FormData();
            payload.append('merchant_id', createForm.data.merchant_id);
            payload.append('original_price', createForm.data.original_price);
            payload.append('produced_at', createForm.data.produced_at);
            payload.append('storage_condition', createForm.data.storage_condition);
            if (createForm.data.storage_detail.trim()) {
                payload.append('storage_detail', createForm.data.storage_detail.trim());
            }
            if (createForm.data.title.trim()) {
                payload.append('title', createForm.data.title.trim());
            }
            const uploadFile = await compressSampleImage(sampleFile);
            payload.append('photo', uploadFile);

            const res = await fetch('/stok/analyze-sample', {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-CSRF-TOKEN': csrfToken,
                },
                body: payload,
            });
            if (res.status === 401 || res.status === 419) {
                setSampleError('Sesi login Anda telah berakhir. Mengarahkan ke halaman login...');
                window.location.href = '/login';
                return;
            }
            if (res.status === 413) {
                throw new Error('Ukuran foto terlalu besar untuk server. Silakan pilih foto yang lebih kecil.');
            }
            const body = (await res.json().catch(() => ({}))) as {
                data?: SampleAnalysisResult;
                message?: string;
            };
            if (!res.ok || !body.data) {
                throw new Error(body.message || 'Gagal menganalisis foto sampel makanan.');
            }

            const analyzed = body.data;
            const midpoint =
                Math.round(
                    ((analyzed.suggested_price_min + analyzed.suggested_price_max) / 2) / 500,
                ) * 500;
            const clampedInitialPrice = Math.min(
                analyzed.suggested_price_max,
                Math.max(analyzed.suggested_price_min, midpoint),
            );

            setAnalysisResult(analyzed);
            createForm.setData((prev) => ({
                ...prev,
                sample_photo_url: analyzed.sample_photo_url,
                edibility_status: analyzed.edibility_status,
                quality_score: String(analyzed.quality_score),
                ai_price_min: String(analyzed.suggested_price_min),
                ai_price_max: String(analyzed.suggested_price_max),
                ai_summary: analyzed.ai_analysis?.summary ?? '',
                discount_price: String(clampedInitialPrice),
            }));
        } catch (error) {
            setSampleError(
                error instanceof Error ? error.message : 'Gagal menganalisis foto sampel.',
            );
        } finally {
            setAnalyzingSample(false);
        }
    };

    const handleCreateSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!analysisResult) {
            setSampleError('Wajib analisis foto sampel makanan sebelum memposting paket harian.');
            return;
        }
        createForm.post('/stok', {
            preserveScroll: true,
            onSuccess: () => {
                setModalOpen(false);
                setSampleFile(null);
                setSamplePreview(null);
                setAnalysisResult(null);
                setSampleError(null);
                createForm.reset(
                    'title',
                    'description',
                    'order_start_time',
                    'order_end_time',
                    'order_days',
                    'sample_photo_url',
                    'quality_score',
                    'ai_price_min',
                    'ai_price_max',
                    'ai_summary',
                );
            },
        });
    };

    const openEditModal = (box: StockBoxRow) => {
        editForm.setData({
            title: box.title,
            description: box.description ?? '',
            original_price: String(box.original_price),
            discount_price: String(box.discount_price),
            stock_available: String(box.stock_available),
            is_active: box.is_active,
            order_start_time: box.order_start_time ?? '',
            order_end_time: box.order_end_time ?? '',
            order_days: box.order_days ?? [],
        });
        editForm.clearErrors();
        setEditingBox(box);
    };

    const handleEditSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!editingBox) {
            return;
        }
        editForm.patch(`/stok/${editingBox.id}`, {
            preserveScroll: true,
            onSuccess: () => setEditingBox(null),
        });
    };

    return (
        <PortalLayout title="Kelola Stok Surplus" sectionLabel="Operasional Mitra">
            {/* Header & Summary */}
            <Card
                as="section"
                variant="subtle"
                className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
            >
                <VStack space="xs">
                    <Heading as="h1" size="2xl">
                        Kelola Stok Surplus Harian
                    </Heading>
                    <Text size="sm" muted>
                        Atur kuota Surprise Box aktif, harga wajar AI, dan jadwal penerimaan.
                    </Text>
                </VStack>

                <HStack space="md" className="flex-wrap">
                    <Box className="rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-2 text-right">
                        <Text size="xs" className="font-medium text-muted">
                            Total Stok Aktif
                        </Text>
                        <Heading size="md" className="text-primary">
                            {totalActiveStock} box (~{(totalActiveStock * 1.25).toFixed(2)} kg CO2e)
                        </Heading>
                    </Box>
                    <Button
                        type="button"
                        disabled={merchants.length === 0}
                        onClick={() => setModalOpen(true)}
                    >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        <ButtonText>Tambah Paket Surplus</ButtonText>
                    </Button>
                </HStack>
            </Card>

            {/* Filter & Search Bar */}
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
                        onChange={(event) => setSearchQuery(event.target.value)}
                        aria-label="Cari paket surplus atau nama outlet"
                        placeholder="Cari nama paket atau outlet..."
                    />
                </Input>

                <HStack
                    space="sm"
                    className="flex-wrap"
                    role="group"
                    aria-label="Filter status paket"
                >
                    {(
                        [
                            { id: 'all', label: 'Semua' },
                            { id: 'active', label: 'Aktif' },
                            { id: 'inactive', label: 'Nonaktif' },
                        ] as const
                    ).map((option) => {
                        const active = statusFilter === option.id;
                        return (
                            <Button
                                key={option.id}
                                type="button"
                                size="sm"
                                variant={active ? 'default' : 'outline'}
                                onClick={() => setStatusFilter(option.id)}
                                className="min-h-[40px] px-4"
                            >
                                <ButtonText>{option.label}</ButtonText>
                            </Button>
                        );
                    })}
                </HStack>
            </Card>

            {/* Stock Cards */}
            {boxes.length === 0 ? (
                <Card as="section" className="border-dashed p-8 text-center">
                    <Package className="mx-auto h-8 w-8 text-muted" aria-hidden="true" />
                    <Heading as="h2" size="md" className="mt-3">
                        Belum ada Surprise Box di database
                    </Heading>
                    <Text size="sm" muted className="mt-1">
                        Klik Tambah Paket Surplus untuk mulai menawarkan pangan surplus.
                    </Text>
                </Card>
            ) : filteredBoxes.length === 0 ? (
                <Card as="section" className="border-dashed p-8 text-center">
                    <Heading as="h2" size="md">
                        Tidak ada paket yang cocok dengan filter
                    </Heading>
                    <Text size="sm" muted className="mt-1">
                        Ubah kata kunci pencarian atau pilih filter status Semua.
                    </Text>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                            setSearchQuery('');
                            setStatusFilter('all');
                        }}
                        className="mt-4 min-h-[40px]"
                    >
                        <ButtonText>Reset Filter</ButtonText>
                    </Button>
                </Card>
            ) : (
                <section className="grid gap-4 md:grid-cols-2">
                    {filteredBoxes.map((box) => {
                        const discountPercent = getDiscountPercent(
                            box.original_price,
                            box.discount_price,
                        );
                        const isBusy = busyBoxId === box.id;
                        const isScheduleClosed = box.is_order_open_now === false;
                        const isDimmed = !box.is_active || isScheduleClosed;

                        return (
                            <Card
                                as="article"
                                key={box.id}
                                variant={isDimmed ? 'subtle' : 'default'}
                                className={`flex flex-col justify-between p-5 transition-opacity ${
                                    isDimmed ? 'opacity-65' : ''
                                }`}
                            >
                                <VStack space="sm">
                                    <HStack className="items-start justify-between gap-3">
                                        <HStack space="md" className="items-start">
                                            {box.sample_photo_url && (
                                                <img
                                                    src={box.sample_photo_url}
                                                    alt={`Sampel ${box.title}`}
                                                    className={`h-14 w-14 shrink-0 rounded-xl border border-outline-variant object-cover ${
                                                        isDimmed ? 'grayscale opacity-70' : ''
                                                    }`}
                                                />
                                            )}
                                            <VStack>
                                                <Text size="xs" bold className="text-secondary">
                                                    {box.merchant_name}
                                                </Text>
                                                <Heading as="h2" size="md">
                                                    {box.title}
                                                </Heading>
                                            </VStack>
                                        </HStack>
                                        <Badge
                                            variant={box.is_active ? 'success' : 'muted'}
                                            className="shrink-0"
                                        >
                                            <BadgeText>
                                                {box.is_active ? 'Aktif' : 'Nonaktif'}
                                            </BadgeText>
                                        </Badge>
                                    </HStack>

                                    <HStack space="sm" className="flex-wrap">
                                        <Badge
                                            variant={
                                                box.edibility_status === 'inedible_compost_feed'
                                                    ? 'warning'
                                                    : 'success'
                                            }
                                        >
                                            <BadgeText>
                                                {box.edibility_status === 'inedible_compost_feed'
                                                    ? 'Pakan Ternak / Kompos'
                                                    : 'Layak Makan'}
                                                {box.quality_score !== null
                                                    ? ` · ${box.quality_score}%`
                                                    : ''}
                                            </BadgeText>
                                        </Badge>
                                        {box.ai_price_min !== null && box.ai_price_max !== null && (
                                            <Text size="xs" className="font-medium text-muted">
                                                Rentang AI: {formatRupiah(box.ai_price_min)} –{' '}
                                                {formatRupiah(box.ai_price_max)}
                                            </Text>
                                        )}
                                    </HStack>

                                    {box.description && (
                                        <Text size="sm" muted>
                                            {box.description}
                                        </Text>
                                    )}

                                    {(box.produced_at || box.storage_condition_label) && (
                                        <Text size="xs" className="text-muted">
                                            {box.produced_at
                                                ? `Dibuat: ${new Date(box.produced_at).toLocaleString(
                                                      'id-ID',
                                                      {
                                                          day: '2-digit',
                                                          month: 'short',
                                                          hour: '2-digit',
                                                          minute: '2-digit',
                                                      },
                                                  )}`
                                                : ''}
                                            {box.produced_at && box.storage_condition_label
                                                ? ' · '
                                                : ''}
                                            {box.storage_condition_label ?? ''}
                                        </Text>
                                    )}

                                    <HStack space="sm" className="flex-wrap text-xs">
                                        <Badge variant="muted">
                                            <Clock
                                                className="h-3.5 w-3.5 text-primary"
                                                aria-hidden="true"
                                            />
                                            <BadgeText>
                                                {box.order_schedule_label ?? 'Setiap Hari'}
                                            </BadgeText>
                                        </Badge>
                                        <Badge
                                            variant={
                                                box.is_order_open_now !== false
                                                    ? 'success'
                                                    : 'destructive'
                                            }
                                        >
                                            <BadgeText>
                                                {box.is_order_open_now !== false
                                                    ? 'Terima Pesanan'
                                                    : 'Di Luar Jadwal'}
                                            </BadgeText>
                                        </Badge>
                                    </HStack>

                                    <HStack className="flex-wrap justify-between gap-2 pt-2">
                                        <HStack space="sm" className="items-baseline">
                                            <Heading size="lg" className="text-primary">
                                                {formatRupiah(box.discount_price)}
                                            </Heading>
                                            <Text size="xs" className="text-muted line-through">
                                                {formatRupiah(box.original_price)}
                                            </Text>
                                        </HStack>
                                        <Badge variant="warning">
                                            <BadgeText>Diskon {discountPercent}%</BadgeText>
                                        </Badge>
                                    </HStack>
                                </VStack>

                                <VStack space="md" className="pt-4">
                                    <Divider />
                                    <Box className="flex flex-wrap items-center justify-between gap-3">
                                        <HStack space="sm">
                                            <Text size="xs" bold className="text-muted">
                                                Stok:
                                            </Text>
                                            <Button
                                                type="button"
                                                size="icon"
                                                variant="outline"
                                                disabled={isBusy || box.stock_available <= 0}
                                                onClick={() => handleAdjustStock(box.id, -1)}
                                                aria-label={`Kurangi stok ${box.title}`}
                                                className="min-h-[38px] min-w-[38px] rounded-xl"
                                            >
                                                <Minus className="h-4 w-4" aria-hidden="true" />
                                            </Button>
                                            <Text size="md" bold className="min-w-[2rem] text-center">
                                                {box.stock_available}
                                            </Text>
                                            <Button
                                                type="button"
                                                size="icon"
                                                variant="outline"
                                                disabled={isBusy}
                                                onClick={() => handleAdjustStock(box.id, 1)}
                                                aria-label={`Tambah stok ${box.title}`}
                                                className="min-h-[38px] min-w-[38px] rounded-xl"
                                            >
                                                <Plus className="h-4 w-4" aria-hidden="true" />
                                            </Button>
                                        </HStack>

                                        <HStack space="sm">
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                disabled={isBusy}
                                                onClick={() => openEditModal(box)}
                                                className="min-h-[38px] rounded-xl text-primary"
                                            >
                                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                                <ButtonText>Jadwal &amp; Edit</ButtonText>
                                            </Button>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                disabled={isBusy}
                                                onClick={() => handleToggleActive(box.id)}
                                                className="min-h-[38px] rounded-xl"
                                            >
                                                <ButtonText>
                                                    {box.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                                                </ButtonText>
                                            </Button>
                                            <Button
                                                type="button"
                                                size="icon"
                                                variant="destructive"
                                                disabled={isBusy}
                                                onClick={() => handleDeleteBox(box)}
                                                aria-label={`Hapus paket ${box.title}`}
                                                className="min-h-[38px] min-w-[38px] rounded-xl"
                                            >
                                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                                            </Button>
                                        </HStack>
                                    </Box>
                                </VStack>
                            </Card>
                        );
                    })}
                </section>
            )}

            {/* Create Surprise Box Modal */}
            <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} size="md">
                <ModalBackdrop />
                <ModalContent aria-labelledby="create-box-title">
                    <ModalHeader>
                        <Heading as="h2" id="create-box-title" size="md">
                            Tambah Paket Surprise Box
                        </Heading>
                        <ModalCloseButton aria-label="Tutup modal">
                            <X className="h-5 w-5" aria-hidden="true" />
                        </ModalCloseButton>
                    </ModalHeader>

                    <form onSubmit={handleCreateSubmit} className="flex min-h-0 flex-1 flex-col">
                        <ModalBody>
                            <VStack space="lg">
                                <FormControl>
                                    <FormControlLabel htmlFor="box-merchant">
                                        <FormControlLabelText>Outlet Mitra</FormControlLabelText>
                                    </FormControlLabel>
                                    <Select
                                        id="box-merchant"
                                        value={createForm.data.merchant_id}
                                        onChange={(event) =>
                                            createForm.setData('merchant_id', event.target.value)
                                        }
                                    >
                                        {merchants.map((m) => (
                                            <option key={m.id} value={m.id}>
                                                {m.store_name}
                                            </option>
                                        ))}
                                    </Select>
                                </FormControl>

                                <FormControl isRequired isInvalid={Boolean(createForm.errors.title)}>
                                    <FormControlLabel htmlFor="box-title">
                                        <FormControlLabelText>Nama Paket</FormControlLabelText>
                                    </FormControlLabel>
                                    <InputField
                                        id="box-title"
                                        type="text"
                                        required
                                        value={createForm.data.title}
                                        onChange={(event) =>
                                            createForm.setData('title', event.target.value)
                                        }
                                        placeholder="Contoh: Surprise Box Pastry Sore"
                                    />
                                    {createForm.errors.title && (
                                        <FormControlError>
                                            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                            <FormControlErrorText>
                                                {createForm.errors.title}
                                            </FormControlErrorText>
                                        </FormControlError>
                                    )}
                                </FormControl>

                                <FormControl>
                                    <FormControlLabel htmlFor="box-description">
                                        <FormControlLabelText>
                                            Deskripsi Isi (Opsional)
                                        </FormControlLabelText>
                                    </FormControlLabel>
                                    <Textarea
                                        id="box-description"
                                        rows={2}
                                        value={createForm.data.description}
                                        onChange={(event) =>
                                            createForm.setData('description', event.target.value)
                                        }
                                        placeholder="Contoh: Campuran 4 roti manis & croissant produksi hari ini"
                                        className="min-h-[68px]"
                                    />
                                </FormControl>

                                <Box className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <FormControl isRequired>
                                        <FormControlLabel htmlFor="box-original-price">
                                            <FormControlLabelText>Harga Normal (Rp)</FormControlLabelText>
                                        </FormControlLabel>
                                        <InputField
                                            id="box-original-price"
                                            type="number"
                                            min={1000}
                                            step={500}
                                            required
                                            value={createForm.data.original_price}
                                            onChange={(event) => {
                                                createForm.setData(
                                                    'original_price',
                                                    event.target.value,
                                                );
                                                setAnalysisResult(null);
                                            }}
                                        />
                                    </FormControl>
                                    <FormControl isRequired>
                                        <FormControlLabel htmlFor="box-stock">
                                            <FormControlLabelText>Kuota Stok</FormControlLabelText>
                                        </FormControlLabel>
                                        <InputField
                                            id="box-stock"
                                            type="number"
                                            min={0}
                                            max={500}
                                            required
                                            value={createForm.data.stock_available}
                                            onChange={(event) =>
                                                createForm.setData(
                                                    'stock_available',
                                                    event.target.value,
                                                )
                                            }
                                        />
                                    </FormControl>
                                </Box>

                                {/* Freshness & Storage */}
                                <Box className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <FormControl isRequired>
                                        <FormControlLabel htmlFor="box-produced-at">
                                            <FormControlLabelText>
                                                Tanggal &amp; Jam Pembuatan
                                            </FormControlLabelText>
                                        </FormControlLabel>
                                        <InputField
                                            id="box-produced-at"
                                            type="datetime-local"
                                            required
                                            value={createForm.data.produced_at}
                                            onChange={(event) => {
                                                createForm.setData('produced_at', event.target.value);
                                                setAnalysisResult(null);
                                            }}
                                        />
                                    </FormControl>
                                    <FormControl isRequired>
                                        <FormControlLabel htmlFor="box-storage-condition">
                                            <FormControlLabelText>
                                                Kondisi Tempat Simpan
                                            </FormControlLabelText>
                                        </FormControlLabel>
                                        <Select
                                            id="box-storage-condition"
                                            required
                                            value={createForm.data.storage_condition}
                                            onChange={(event) => {
                                                createForm.setData(
                                                    'storage_condition',
                                                    event.target.value,
                                                );
                                                setAnalysisResult(null);
                                            }}
                                        >
                                            {(storageOptions.length > 0
                                                ? storageOptions
                                                : [
                                                      ['chiller_fridge', 'Kulkas / Chiller (0–4°C)'],
                                                      ['freezer', 'Freezer (<0°C)'],
                                                      [
                                                          'warm_display',
                                                          'Penghangat / Warmer (>60°C)',
                                                      ],
                                                      [
                                                          'closed_room_temp',
                                                          'Wadah Tertutup (Suhu Ruang)',
                                                      ],
                                                      [
                                                          'open_display_room_temp',
                                                          'Etalase / Meja Terbuka (Suhu Ruang)',
                                                      ],
                                                  ]
                                            ).map(([value, label]) => (
                                                <option key={value} value={value}>
                                                    {label}
                                                </option>
                                            ))}
                                        </Select>
                                    </FormControl>
                                </Box>

                                <FormControl>
                                    <FormControlLabel htmlFor="box-storage-detail">
                                        <FormControlLabelText>
                                            Detail Lokasi Simpan (Opsional)
                                        </FormControlLabelText>
                                    </FormControlLabel>
                                    <InputField
                                        id="box-storage-detail"
                                        type="text"
                                        value={createForm.data.storage_detail}
                                        onChange={(event) => {
                                            createForm.setData('storage_detail', event.target.value);
                                            setAnalysisResult(null);
                                        }}
                                        placeholder="Contoh: Etalase kaca berpendingin sejak jam 10 pagi"
                                    />
                                </FormControl>

                                {/* Daily Sample Photo & AI Quality Verification */}
                                <Card variant="subtle" size="sm">
                                    <VStack space="md">
                                        <HStack className="flex-wrap justify-between gap-2">
                                            <VStack>
                                                <Text size="xs" bold>
                                                    1. Foto Sampel Makanan Harian (Wajib)
                                                </Text>
                                                <Text size="xs" muted>
                                                    Gemma AI mengecek kelayakan &amp; rentang harga wajar.
                                                </Text>
                                            </VStack>
                                            <label
                                                htmlFor="box-sample-photo"
                                                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-lowest px-3.5 py-1.5 text-xs font-semibold text-primary hover:bg-surface-container-high"
                                            >
                                                <Camera className="h-4 w-4" aria-hidden="true" />
                                                <span>
                                                    {sampleFile ? 'Ganti Foto' : 'Ambil / Pilih Foto'}
                                                </span>
                                                <input
                                                    id="box-sample-photo"
                                                    type="file"
                                                    accept="image/*"
                                                    capture="environment"
                                                    onChange={handleSampleFileChange}
                                                    className="sr-only"
                                                />
                                            </label>
                                        </HStack>

                                        {samplePreview && (
                                            <Box className="flex flex-col gap-3 sm:flex-row sm:items-center">
                                                <img
                                                    src={samplePreview}
                                                    alt="Pratinjau foto sampel makanan"
                                                    className="h-24 w-24 shrink-0 rounded-xl border border-outline-variant object-cover"
                                                />
                                                <VStack space="sm" className="flex-1">
                                                    <Button
                                                        type="button"
                                                        variant="secondary"
                                                        size="sm"
                                                        disabled={analyzingSample}
                                                        onClick={() => void handleAnalyzeSample()}
                                                        className="w-full"
                                                    >
                                                        {analyzingSample ? (
                                                            <ButtonSpinner />
                                                        ) : (
                                                            <Sparkles
                                                                className="h-4 w-4"
                                                                aria-hidden="true"
                                                            />
                                                        )}
                                                        <ButtonText>
                                                            {analyzingSample
                                                                ? 'Menganalisis via Gemma 4...'
                                                                : 'Analisis Kualitas & Harga AI'}
                                                        </ButtonText>
                                                    </Button>
                                                    {analysisResult && (
                                                        <HStack space="xs" className="text-secondary">
                                                            <CheckCircle2
                                                                className="h-4 w-4 shrink-0"
                                                                aria-hidden="true"
                                                            />
                                                            <Text size="xs" bold className="text-secondary">
                                                                Analisis selesai — atur harga lewat slider.
                                                            </Text>
                                                        </HStack>
                                                    )}
                                                </VStack>
                                            </Box>
                                        )}

                                        {sampleError && (
                                            <p
                                                role="alert"
                                                className="flex items-center gap-1.5 text-xs font-semibold text-error"
                                            >
                                                <AlertCircle
                                                    className="h-4 w-4 shrink-0"
                                                    aria-hidden="true"
                                                />
                                                <span>{sampleError}</span>
                                            </p>
                                        )}

                                        {analysisResult && (
                                            <Card size="sm">
                                                <VStack space="md">
                                                    <HStack className="flex-wrap justify-between gap-2">
                                                        <Text size="xs" bold>
                                                            Skor Kelayakan AI: {analysisResult.quality_score}%
                                                        </Text>
                                                        <Badge
                                                            variant={
                                                                analysisResult.edibility_status ===
                                                                'inedible_compost_feed'
                                                                    ? 'warning'
                                                                    : 'success'
                                                            }
                                                        >
                                                            <BadgeText>
                                                                {analysisResult.edibility_status ===
                                                                'inedible_compost_feed'
                                                                    ? 'Pakan Ternak / Kompos'
                                                                    : 'Layak Makan'}
                                                            </BadgeText>
                                                        </Badge>
                                                    </HStack>

                                                    <Progress
                                                        value={analysisResult.quality_score}
                                                        size="md"
                                                        aria-label="Skor kelayakan AI"
                                                    >
                                                        <ProgressFilledTrack
                                                            tone={
                                                                analysisResult.edibility_status ===
                                                                'inedible_compost_feed'
                                                                    ? 'tertiary'
                                                                    : 'secondary'
                                                            }
                                                        />
                                                    </Progress>

                                                    {analysisResult.ai_analysis?.summary && (
                                                        <Text size="xs" muted className="leading-relaxed">
                                                            {analysisResult.ai_analysis.summary}
                                                        </Text>
                                                    )}

                                                    <Divider />

                                                    <VStack space="xs">
                                                        <HStack className="justify-between">
                                                            <label
                                                                htmlFor="box-price-slider"
                                                                className="text-xs font-bold text-on-surface"
                                                            >
                                                                2. Slider Harga Jual Wajar
                                                            </label>
                                                            <Text
                                                                as="span"
                                                                size="sm"
                                                                bold
                                                                className="text-primary"
                                                            >
                                                                {formatRupiah(
                                                                    Number(
                                                                        createForm.data
                                                                            .discount_price || 0,
                                                                    ),
                                                                )}{' '}
                                                                (Hemat{' '}
                                                                {getDiscountPercent(
                                                                    Number(
                                                                        createForm.data
                                                                            .original_price || 1,
                                                                    ),
                                                                    Number(
                                                                        createForm.data
                                                                            .discount_price || 0,
                                                                    ),
                                                                )}
                                                                %)
                                                            </Text>
                                                        </HStack>
                                                        <input
                                                            id="box-price-slider"
                                                            type="range"
                                                            min={analysisResult.suggested_price_min}
                                                            max={analysisResult.suggested_price_max}
                                                            step={500}
                                                            value={createForm.data.discount_price}
                                                            onChange={(event) =>
                                                                createForm.setData(
                                                                    'discount_price',
                                                                    event.target.value,
                                                                )
                                                            }
                                                            className="h-2 w-full cursor-pointer accent-primary"
                                                        />
                                                        <HStack className="justify-between text-[11px] font-semibold text-muted">
                                                            <span>
                                                                Min:{' '}
                                                                {formatRupiah(
                                                                    analysisResult.suggested_price_min,
                                                                )}
                                                            </span>
                                                            <span>
                                                                Max:{' '}
                                                                {formatRupiah(
                                                                    analysisResult.suggested_price_max,
                                                                )}
                                                            </span>
                                                        </HStack>
                                                    </VStack>
                                                </VStack>
                                            </Card>
                                        )}
                                    </VStack>
                                </Card>

                                <OrderScheduleFields
                                    idPrefix="create"
                                    dayOptions={orderDayOptions}
                                    days={createForm.data.order_days}
                                    startTime={createForm.data.order_start_time}
                                    endTime={createForm.data.order_end_time}
                                    onDaysChange={(days) => createForm.setData('order_days', days)}
                                    onStartTimeChange={(v) =>
                                        createForm.setData('order_start_time', v)
                                    }
                                    onEndTimeChange={(v) => createForm.setData('order_end_time', v)}
                                    error={
                                        createForm.errors.order_start_time ||
                                        createForm.errors.order_end_time
                                    }
                                />

                                {(createForm.errors.discount_price ||
                                    createForm.errors.original_price ||
                                    createForm.errors.stock_available ||
                                    createForm.errors.merchant_id) && (
                                    <VStack space="xs" role="alert" className="text-error">
                                        {[
                                            createForm.errors.merchant_id,
                                            createForm.errors.original_price,
                                            createForm.errors.discount_price,
                                            createForm.errors.stock_available,
                                        ]
                                            .filter(Boolean)
                                            .map((err, idx) => (
                                                <HStack key={idx} space="xs">
                                                    <AlertCircle
                                                        className="h-4 w-4 shrink-0"
                                                        aria-hidden="true"
                                                    />
                                                    <Text size="xs" bold className="text-error">
                                                        {err}
                                                    </Text>
                                                </HStack>
                                            ))}
                                    </VStack>
                                )}
                            </VStack>
                        </ModalBody>

                        <ModalFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setModalOpen(false)}
                                className="rounded-xl"
                            >
                                <ButtonText>Batal</ButtonText>
                            </Button>
                            <Button
                                type="submit"
                                disabled={createForm.processing || !analysisResult}
                                className="rounded-xl"
                            >
                                {createForm.processing && <ButtonSpinner />}
                                <ButtonText>
                                    {createForm.processing
                                        ? 'Mengunggah...'
                                        : 'Upload & Terbitkan Paket'}
                                </ButtonText>
                            </Button>
                        </ModalFooter>
                    </form>
                </ModalContent>
            </Modal>

            {/* Edit Surprise Box Modal */}
            <Modal isOpen={Boolean(editingBox)} onClose={() => setEditingBox(null)} size="md">
                <ModalBackdrop />
                <ModalContent aria-labelledby="edit-box-title">
                    <ModalHeader>
                        <Heading as="h2" id="edit-box-title" size="md">
                            Edit Paket &amp; Jadwal Pesanan
                        </Heading>
                        <ModalCloseButton aria-label="Tutup modal edit">
                            <X className="h-5 w-5" aria-hidden="true" />
                        </ModalCloseButton>
                    </ModalHeader>

                    <form onSubmit={handleEditSubmit} className="flex min-h-0 flex-1 flex-col">
                        <ModalBody>
                            <VStack space="lg">
                                <FormControl isRequired>
                                    <FormControlLabel htmlFor="edit-box-title-input">
                                        <FormControlLabelText>Nama Paket</FormControlLabelText>
                                    </FormControlLabel>
                                    <InputField
                                        id="edit-box-title-input"
                                        type="text"
                                        required
                                        value={editForm.data.title}
                                        onChange={(event) =>
                                            editForm.setData('title', event.target.value)
                                        }
                                    />
                                </FormControl>

                                <FormControl>
                                    <FormControlLabel htmlFor="edit-box-description">
                                        <FormControlLabelText>
                                            Deskripsi (Opsional)
                                        </FormControlLabelText>
                                    </FormControlLabel>
                                    <Textarea
                                        id="edit-box-description"
                                        rows={2}
                                        value={editForm.data.description}
                                        onChange={(event) =>
                                            editForm.setData('description', event.target.value)
                                        }
                                        className="min-h-[68px]"
                                    />
                                </FormControl>

                                <Box className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                    <FormControl isRequired>
                                        <FormControlLabel htmlFor="edit-box-original-price">
                                            <FormControlLabelText>Harga Normal</FormControlLabelText>
                                        </FormControlLabel>
                                        <InputField
                                            id="edit-box-original-price"
                                            type="number"
                                            min={1000}
                                            required
                                            value={editForm.data.original_price}
                                            onChange={(event) =>
                                                editForm.setData('original_price', event.target.value)
                                            }
                                        />
                                    </FormControl>
                                    <FormControl isRequired>
                                        <FormControlLabel htmlFor="edit-box-discount-price">
                                            <FormControlLabelText>Harga Jual</FormControlLabelText>
                                        </FormControlLabel>
                                        <InputField
                                            id="edit-box-discount-price"
                                            type="number"
                                            min={500}
                                            required
                                            value={editForm.data.discount_price}
                                            onChange={(event) =>
                                                editForm.setData('discount_price', event.target.value)
                                            }
                                        />
                                    </FormControl>
                                    <FormControl isRequired>
                                        <FormControlLabel htmlFor="edit-box-stock">
                                            <FormControlLabelText>Stok</FormControlLabelText>
                                        </FormControlLabel>
                                        <InputField
                                            id="edit-box-stock"
                                            type="number"
                                            min={0}
                                            max={500}
                                            required
                                            value={editForm.data.stock_available}
                                            onChange={(event) =>
                                                editForm.setData(
                                                    'stock_available',
                                                    event.target.value,
                                                )
                                            }
                                        />
                                    </FormControl>
                                </Box>

                                <OrderScheduleFields
                                    idPrefix="edit"
                                    dayOptions={orderDayOptions}
                                    days={editForm.data.order_days}
                                    startTime={editForm.data.order_start_time}
                                    endTime={editForm.data.order_end_time}
                                    onDaysChange={(days) => editForm.setData('order_days', days)}
                                    onStartTimeChange={(v) =>
                                        editForm.setData('order_start_time', v)
                                    }
                                    onEndTimeChange={(v) => editForm.setData('order_end_time', v)}
                                    error={
                                        editForm.errors.order_start_time ||
                                        editForm.errors.order_end_time
                                    }
                                />

                                <HStack
                                    space="md"
                                    className="justify-between rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2.5"
                                >
                                    <Text size="sm" bold>
                                        Paket aktif dan tampil ke pembeli
                                    </Text>
                                    <Switch
                                        value={editForm.data.is_active}
                                        onValueChange={(checked) =>
                                            editForm.setData('is_active', checked)
                                        }
                                        aria-label="Aktifkan atau nonaktifkan paket"
                                    />
                                </HStack>

                                {(editForm.errors.title ||
                                    editForm.errors.discount_price ||
                                    editForm.errors.stock_available) && (
                                    <Text role="alert" size="xs" bold className="text-error">
                                        {editForm.errors.title ||
                                            editForm.errors.discount_price ||
                                            editForm.errors.stock_available}
                                    </Text>
                                )}
                            </VStack>
                        </ModalBody>

                        <ModalFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setEditingBox(null)}
                                className="rounded-xl"
                            >
                                <ButtonText>Batal</ButtonText>
                            </Button>
                            <Button
                                type="submit"
                                disabled={editForm.processing}
                                className="rounded-xl"
                            >
                                {editForm.processing && <ButtonSpinner />}
                                <ButtonText>
                                    {editForm.processing ? 'Menyimpan...' : 'Simpan Perubahan'}
                                </ButtonText>
                            </Button>
                        </ModalFooter>
                    </form>
                </ModalContent>
            </Modal>
        </PortalLayout>
    );
}
