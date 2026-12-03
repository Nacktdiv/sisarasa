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
        <div className="space-y-3 rounded-xl border border-outline-variant bg-surface-container-low p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <p className="text-xs font-bold text-on-surface">
                        Jadwal Penerimaan Pesanan Produk (Opsional)
                    </p>
                    <p className="text-[11px] text-on-surface-variant">
                        Kosongkan jika produk boleh dipesan kapan saja selama stok aktif.
                    </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                    <button
                        type="button"
                        onClick={() => onDaysChange([])}
                        className="min-h-[34px] rounded-full border border-outline-variant bg-surface-container-lowest px-2.5 text-[11px] font-semibold text-on-surface hover:bg-surface-container-high"
                    >
                        Setiap Hari
                    </button>
                    <button
                        type="button"
                        onClick={() => onDaysChange([1, 2, 3, 4, 5])}
                        className="min-h-[34px] rounded-full border border-outline-variant bg-surface-container-lowest px-2.5 text-[11px] font-semibold text-on-surface hover:bg-surface-container-high"
                    >
                        Sen–Jum
                    </button>
                    <button
                        type="button"
                        onClick={() => onDaysChange([6, 7])}
                        className="min-h-[34px] rounded-full border border-outline-variant bg-surface-container-lowest px-2.5 text-[11px] font-semibold text-on-surface hover:bg-surface-container-high"
                    >
                        Sab–Min
                    </button>
                    {(startTime || endTime) && (
                        <button
                            type="button"
                            onClick={() => {
                                onStartTimeChange('');
                                onEndTimeChange('');
                            }}
                            className="min-h-[34px] rounded-full border border-outline-variant bg-surface-container-lowest px-2.5 text-[11px] font-semibold text-primary hover:bg-surface-container-high"
                        >
                            Bebas Jam
                        </button>
                    )}
                </div>
            </div>

            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pilih hari terima pesanan">
                {entries.map(([key, label]) => {
                    const dayNum = Number(key);
                    const selected = days.includes(dayNum);
                    return (
                        <button
                            key={key}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => toggleDay(dayNum)}
                            className={`min-h-[40px] min-w-[44px] rounded-xl border px-2.5 text-xs font-semibold transition-colors ${
                                selected
                                    ? 'border-primary-container bg-primary-container text-on-primary'
                                    : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-high'
                            }`}
                        >
                            {label}
                        </button>
                    );
                })}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                    <label
                        htmlFor={`${idPrefix}-order-start`}
                        className="block text-xs font-semibold text-on-surface-variant"
                    >
                        Jam Mulai Terima Pesanan
                    </label>
                    <input
                        id={`${idPrefix}-order-start`}
                        type="time"
                        value={startTime}
                        onChange={(event) => onStartTimeChange(event.target.value)}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface"
                    />
                </div>
                <div>
                    <label
                        htmlFor={`${idPrefix}-order-end`}
                        className="block text-xs font-semibold text-on-surface-variant"
                    >
                        Jam Tutup Terima Pesanan
                    </label>
                    <input
                        id={`${idPrefix}-order-end`}
                        type="time"
                        value={endTime}
                        onChange={(event) => onEndTimeChange(event.target.value)}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface"
                    />
                </div>
            </div>

            {error && (
                <p role="alert" className="flex items-center gap-1.5 text-xs font-semibold text-error">
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                </p>
            )}
        </div>
    );
}

function defaultProducedAtInput(): string {
    const d = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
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

    useEffect(() => {
        if (!modalOpen && !editingBox) {
            return;
        }
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setModalOpen(false);
                setEditingBox(null);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [modalOpen, editingBox]);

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
            payload.append('photo', sampleFile);

            const res = await fetch('/stok/analyze-sample', {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrfToken,
                },
                body: payload,
            });
            const body = (await res.json()) as {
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
            <section className="flex flex-col justify-between gap-4 rounded-2xl border border-outline-variant bg-surface-container-low p-5 sm:flex-row sm:items-center sm:p-6">
                <div className="space-y-1">
                    <h1 className="text-2xl font-bold tracking-tight text-on-surface">
                        Kelola Stok Surplus Harian
                    </h1>
                    <p className="text-sm text-on-surface-variant">
                        Atur kuota Surprise Box aktif, harga diskon 50% hingga 70%, dan status ketersediaan outlet.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <div className="rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-2 text-right">
                        <p className="text-xs font-medium text-muted">Total Stok Aktif</p>
                        <p className="text-lg font-bold text-primary">
                            {totalActiveStock} box (~{(totalActiveStock * 1.25).toFixed(2)} kg CO2e)
                        </p>
                    </div>
                    <button
                        type="button"
                        disabled={merchants.length === 0}
                        onClick={() => setModalOpen(true)}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary-container px-5 py-2.5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary disabled:opacity-50"
                    >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        <span>Tambah Paket Surplus</span>
                    </button>
                </div>
            </section>

            {/* Filter & Search Bar */}
            <section className="flex flex-col justify-between gap-3 rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                    <Search
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
                        aria-hidden="true"
                    />
                    <input
                        type="search"
                        value={searchQuery}
                        onChange={(event) => setSearchQuery(event.target.value)}
                        aria-label="Cari paket surplus atau nama outlet"
                        placeholder="Cari nama paket atau outlet..."
                        className="min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low py-2 pr-4 pl-10 text-sm text-on-surface placeholder:text-muted focus:border-primary focus:bg-surface-container-lowest"
                    />
                </div>

                <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter status paket">
                    {(
                        [
                            { id: 'all', label: 'Semua' },
                            { id: 'active', label: 'Aktif' },
                            { id: 'inactive', label: 'Nonaktif' },
                        ] as const
                    ).map((option) => {
                        const active = statusFilter === option.id;
                        return (
                            <button
                                key={option.id}
                                type="button"
                                onClick={() => setStatusFilter(option.id)}
                                className={`min-h-[40px] rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                                    active
                                        ? 'bg-primary-container text-on-primary'
                                        : 'border border-outline-variant bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high'
                                }`}
                            >
                                {option.label}
                            </button>
                        );
                    })}
                </div>
            </section>

            {/* Stock Cards / List */}
            {boxes.length === 0 ? (
                <section className="rounded-2xl border border-dashed border-outline-variant bg-surface-container-lowest p-8 text-center">
                    <Package className="mx-auto h-8 w-8 text-muted" aria-hidden="true" />
                    <h2 className="mt-3 text-base font-bold text-on-surface">
                        Belum ada Surprise Box di database
                    </h2>
                    <p className="mt-1 text-sm text-on-surface-variant">
                        Klik Tambah Paket Surplus untuk mulai menawarkan roti atau pangan sisa layak konsumsi.
                    </p>
                </section>
            ) : filteredBoxes.length === 0 ? (
                <section className="rounded-2xl border border-dashed border-outline-variant bg-surface-container-lowest p-8 text-center">
                    <h2 className="text-base font-bold text-on-surface">
                        Tidak ada paket yang cocok dengan filter
                    </h2>
                    <p className="mt-1 text-sm text-on-surface-variant">
                        Ubah kata kunci pencarian atau pilih filter status Semua.
                    </p>
                    <button
                        type="button"
                        onClick={() => {
                            setSearchQuery('');
                            setStatusFilter('all');
                        }}
                        className="mt-4 inline-flex min-h-[40px] items-center rounded-full border border-outline-variant bg-surface-container-low px-4 py-2 text-xs font-semibold text-on-surface hover:bg-surface-container-high"
                    >
                        Reset Filter
                    </button>
                </section>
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
                            <article
                                key={box.id}
                                className={`flex flex-col justify-between rounded-2xl border p-5 transition-opacity ${
                                    isDimmed
                                        ? 'border-outline-variant/60 bg-surface-container opacity-65'
                                        : 'border-outline-variant bg-surface-container-lowest'
                                }`}
                            >
                                <div>
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex items-start gap-3">
                                            {box.sample_photo_url && (
                                                <img
                                                    src={box.sample_photo_url}
                                                    alt={`Sampel ${box.title}`}
                                                    className={`h-14 w-14 shrink-0 rounded-xl border border-outline-variant object-cover ${
                                                        isDimmed ? 'grayscale opacity-70' : ''
                                                    }`}
                                                />
                                            )}
                                            <div>
                                                <p className="text-xs font-semibold text-secondary">
                                                    {box.merchant_name}
                                                </p>
                                                <h2 className="mt-0.5 text-lg font-bold text-on-surface">
                                                    {box.title}
                                                </h2>
                                            </div>
                                        </div>
                                        <span
                                            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
                                                box.is_active
                                                    ? 'bg-secondary-container text-on-secondary-container'
                                                    : 'bg-surface-container-high text-on-surface-variant'
                                            }`}
                                        >
                                            {box.is_active ? 'Aktif' : 'Nonaktif'}
                                        </span>
                                    </div>

                                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                        <span
                                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                                box.edibility_status === 'inedible_compost_feed'
                                                    ? 'bg-tertiary-fixed text-on-tertiary-fixed-variant'
                                                    : 'bg-secondary-container text-on-secondary-container'
                                            }`}
                                        >
                                            {box.edibility_status === 'inedible_compost_feed'
                                                ? 'Pakan Ternak / Kompos'
                                                : 'Layak Makan'}
                                            {box.quality_score !== null ? ` · ${box.quality_score}%` : ''}
                                        </span>
                                        {box.ai_price_min !== null && box.ai_price_max !== null && (
                                            <span className="text-xs font-medium text-muted">
                                                Rentang AI: {formatRupiah(box.ai_price_min)} –{' '}
                                                {formatRupiah(box.ai_price_max)}
                                            </span>
                                        )}
                                    </div>

                                    {box.description && (
                                        <p className="mt-2 text-sm text-on-surface-variant">
                                            {box.description}
                                        </p>
                                    )}

                                    {(box.produced_at || box.storage_condition_label) && (
                                        <p className="mt-1.5 text-xs text-muted">
                                            {box.produced_at
                                                ? `Dibuat: ${new Date(box.produced_at).toLocaleString('id-ID', {
                                                      day: '2-digit',
                                                      month: 'short',
                                                      hour: '2-digit',
                                                      minute: '2-digit',
                                                  })}`
                                                : ''}
                                            {box.produced_at && box.storage_condition_label ? ' · ' : ''}
                                            {box.storage_condition_label ?? ''}
                                        </p>
                                    )}

                                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                                        <span className="inline-flex items-center gap-1 rounded-full bg-surface-container-low px-2.5 py-0.5 font-semibold text-on-surface-variant">
                                            <Clock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                                            Jadwal Pesan: {box.order_schedule_label ?? 'Setiap Hari · Bebas Jam Pesan'}
                                        </span>
                                        <span
                                            className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                                                box.is_order_open_now !== false
                                                    ? 'bg-secondary-container text-on-secondary-container'
                                                    : 'bg-error-container text-on-error-container'
                                            }`}
                                        >
                                            {box.is_order_open_now !== false ? 'Terima Pesanan' : 'Di Luar Jadwal'}
                                        </span>
                                    </div>

                                    <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-surface-container-low px-4 py-3">
                                        <div className="flex items-baseline gap-2">
                                            <span className="text-lg font-bold text-primary">
                                                {formatRupiah(box.discount_price)}
                                            </span>
                                            <span className="text-xs text-muted line-through">
                                                {formatRupiah(box.original_price)}
                                            </span>
                                        </div>
                                        <span className="rounded-full bg-tertiary-fixed px-2.5 py-0.5 text-xs font-bold text-on-tertiary-fixed-variant">
                                            Diskon {discountPercent}%
                                        </span>
                                    </div>
                                </div>

                                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant/60 pt-4">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-semibold text-muted">Stok:</span>
                                        <button
                                            type="button"
                                            disabled={isBusy || box.stock_available <= 0}
                                            onClick={() => handleAdjustStock(box.id, -1)}
                                            aria-label={`Kurangi stok ${box.title}`}
                                            className="flex h-10 w-10 items-center justify-center rounded-xl border border-outline-variant bg-surface-container-low text-on-surface hover:bg-surface-container-high disabled:opacity-40"
                                        >
                                            <Minus className="h-4 w-4" aria-hidden="true" />
                                        </button>
                                        <span className="min-w-[2.5rem] text-center text-base font-bold text-on-surface">
                                            {box.stock_available}
                                        </span>
                                        <button
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() => handleAdjustStock(box.id, 1)}
                                            aria-label={`Tambah stok ${box.title}`}
                                            className="flex h-10 w-10 items-center justify-center rounded-xl border border-outline-variant bg-surface-container-low text-on-surface hover:bg-surface-container-high disabled:opacity-40"
                                        >
                                            <Plus className="h-4 w-4" aria-hidden="true" />
                                        </button>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() => openEditModal(box)}
                                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-outline-variant bg-surface-container-low px-3 py-1.5 text-xs font-semibold text-primary hover:bg-surface-container-high disabled:opacity-50"
                                        >
                                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                            <span>Jadwal &amp; Edit</span>
                                        </button>
                                        <button
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() => handleToggleActive(box.id)}
                                            className="min-h-[40px] rounded-xl border border-outline-variant bg-surface-container-low px-3 py-1.5 text-xs font-semibold text-on-surface hover:bg-surface-container-high disabled:opacity-50"
                                        >
                                            {box.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                                        </button>
                                        <button
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() => handleDeleteBox(box)}
                                            aria-label={`Hapus paket ${box.title}`}
                                            className="flex h-10 w-10 items-center justify-center rounded-xl border border-error/30 bg-error-container text-on-error-container hover:opacity-90 disabled:opacity-50"
                                        >
                                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                                        </button>
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </section>
            )}

            {/* Create Surprise Box Modal */}
            {modalOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 p-4"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="create-box-title"
                >
                    <div
                        className="fixed inset-0"
                        onClick={() => setModalOpen(false)}
                        aria-hidden="true"
                    />
                    <div className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-outline-variant bg-surface-container-lowest p-6 shadow-xl">
                        <div className="flex items-center justify-between">
                            <h2 id="create-box-title" className="text-lg font-bold text-on-surface">
                                Tambah Paket Surprise Box
                            </h2>
                            <button
                                type="button"
                                onClick={() => setModalOpen(false)}
                                aria-label="Tutup modal"
                                className="flex h-10 w-10 items-center justify-center rounded-xl text-on-surface-variant hover:bg-surface-container-high"
                            >
                                <X className="h-5 w-5" aria-hidden="true" />
                            </button>
                        </div>

                        <form onSubmit={handleCreateSubmit} className="mt-4 space-y-4">
                            <div>
                                <label
                                    htmlFor="box-merchant"
                                    className="block text-xs font-semibold text-on-surface-variant"
                                >
                                    Outlet Mitra
                                </label>
                                <select
                                    id="box-merchant"
                                    value={createForm.data.merchant_id}
                                    onChange={(event) =>
                                        createForm.setData('merchant_id', event.target.value)
                                    }
                                    className="mt-1 min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-sm text-on-surface"
                                >
                                    {merchants.map((m) => (
                                        <option key={m.id} value={m.id}>
                                            {m.store_name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label
                                    htmlFor="box-title"
                                    className="block text-xs font-semibold text-on-surface-variant"
                                >
                                    Nama Paket
                                </label>
                                <input
                                    id="box-title"
                                    type="text"
                                    required
                                    value={createForm.data.title}
                                    onChange={(event) =>
                                        createForm.setData('title', event.target.value)
                                    }
                                    placeholder="Contoh: Surprise Box Pastry Sore"
                                    className="mt-1 min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-sm text-on-surface placeholder:text-muted"
                                />
                                {createForm.errors.title && (
                                    <p role="alert" className="mt-1 flex items-center gap-1 text-xs font-semibold text-error">
                                        <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                        {createForm.errors.title}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label
                                    htmlFor="box-description"
                                    className="block text-xs font-semibold text-on-surface-variant"
                                >
                                    Deskripsi Isi (Opsional)
                                </label>
                                <textarea
                                    id="box-description"
                                    rows={2}
                                    value={createForm.data.description}
                                    onChange={(event) =>
                                        createForm.setData('description', event.target.value)
                                    }
                                    placeholder="Contoh: Campuran 4 roti manis & croissant produksi hari ini"
                                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-sm text-on-surface placeholder:text-muted"
                                />
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                    <label
                                        htmlFor="box-original-price"
                                        className="block text-xs font-semibold text-on-surface-variant"
                                    >
                                        Harga Normal (Rp)
                                    </label>
                                    <input
                                        id="box-original-price"
                                        type="number"
                                        min={1000}
                                        step={500}
                                        required
                                        value={createForm.data.original_price}
                                        onChange={(event) => {
                                            createForm.setData('original_price', event.target.value);
                                            setAnalysisResult(null);
                                        }}
                                        className="mt-1 min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-sm text-on-surface"
                                    />
                                </div>
                                <div>
                                    <label
                                        htmlFor="box-stock"
                                        className="block text-xs font-semibold text-on-surface-variant"
                                    >
                                        Kuota Stok
                                    </label>
                                    <input
                                        id="box-stock"
                                        type="number"
                                        min={0}
                                        max={500}
                                        required
                                        value={createForm.data.stock_available}
                                        onChange={(event) =>
                                            createForm.setData('stock_available', event.target.value)
                                        }
                                        className="mt-1 min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-sm text-on-surface"
                                    />
                                </div>
                            </div>

                            {/* Freshness & Storage Context (Required before AI Check) */}
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                    <label
                                        htmlFor="box-produced-at"
                                        className="block text-xs font-semibold text-on-surface-variant"
                                    >
                                        Tanggal &amp; Jam Pembuatan (Wajib)
                                    </label>
                                    <input
                                        id="box-produced-at"
                                        type="datetime-local"
                                        required
                                        value={createForm.data.produced_at}
                                        onChange={(event) => {
                                            createForm.setData('produced_at', event.target.value);
                                            setAnalysisResult(null);
                                        }}
                                        className="mt-1 min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-sm text-on-surface"
                                    />
                                </div>
                                <div>
                                    <label
                                        htmlFor="box-storage-condition"
                                        className="block text-xs font-semibold text-on-surface-variant"
                                    >
                                        Kondisi Tempat Penyimpanan (Wajib)
                                    </label>
                                    <select
                                        id="box-storage-condition"
                                        required
                                        value={createForm.data.storage_condition}
                                        onChange={(event) => {
                                            createForm.setData('storage_condition', event.target.value);
                                            setAnalysisResult(null);
                                        }}
                                        className="mt-1 min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-sm text-on-surface"
                                    >
                                        {(storageOptions.length > 0
                                            ? storageOptions
                                            : [
                                                  ['chiller_fridge', 'Kulkas / Chiller (0–4°C)'],
                                                  ['freezer', 'Freezer (<0°C)'],
                                                  ['warm_display', 'Penghangat / Warmer (>60°C)'],
                                                  ['closed_room_temp', 'Wadah Tertutup (Suhu Ruang)'],
                                                  ['open_display_room_temp', 'Etalase / Meja Terbuka (Suhu Ruang)'],
                                              ]
                                        ).map(([value, label]) => (
                                            <option key={value} value={value}>
                                                {label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label
                                    htmlFor="box-storage-detail"
                                    className="block text-xs font-semibold text-on-surface-variant"
                                >
                                    Detail Lokasi Simpan (Opsional)
                                </label>
                                <input
                                    id="box-storage-detail"
                                    type="text"
                                    value={createForm.data.storage_detail}
                                    onChange={(event) => {
                                        createForm.setData('storage_detail', event.target.value);
                                        setAnalysisResult(null);
                                    }}
                                    placeholder="Contoh: Disimpan di etalase kaca berpendingin sejak jam 10 pagi"
                                    className="mt-1 min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-sm text-on-surface placeholder:text-muted"
                                />
                            </div>

                            {/* Daily Sample Photo & AI Quality Verification */}
                            <div className="space-y-3 rounded-xl border border-outline-variant bg-surface-container-low p-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <p className="text-xs font-bold text-on-surface">
                                            1. Foto Sampel Makanan Harian (Wajib)
                                        </p>
                                        <p className="text-[11px] text-on-surface-variant">
                                            Gemma 4 26B mengecek kelayakan makan dan rentang harga wajar.
                                        </p>
                                    </div>
                                    <label
                                        htmlFor="box-sample-photo"
                                        className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-lowest px-3.5 py-1.5 text-xs font-semibold text-primary hover:bg-surface-container-high"
                                    >
                                        <Camera className="h-4 w-4" aria-hidden="true" />
                                        <span>{sampleFile ? 'Ganti Foto' : 'Ambil / Pilih Foto'}</span>
                                        <input
                                            id="box-sample-photo"
                                            type="file"
                                            accept="image/*"
                                            capture="environment"
                                            onChange={handleSampleFileChange}
                                            className="sr-only"
                                        />
                                    </label>
                                </div>

                                {samplePreview && (
                                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                                        <img
                                            src={samplePreview}
                                            alt="Pratinjau foto sampel makanan"
                                            className="h-24 w-24 shrink-0 rounded-xl border border-outline-variant object-cover"
                                        />
                                        <div className="flex-1 space-y-2">
                                            <button
                                                type="button"
                                                disabled={analyzingSample}
                                                onClick={() => void handleAnalyzeSample()}
                                                className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-full bg-secondary px-4 py-2 text-xs font-semibold text-on-secondary transition-opacity hover:opacity-90 disabled:opacity-60"
                                            >
                                                <Sparkles className="h-4 w-4" aria-hidden="true" />
                                                <span>
                                                    {analyzingSample
                                                        ? 'Menganalisis via Gemma 4...'
                                                        : 'Analisis Kualitas & Harga AI'}
                                                </span>
                                            </button>
                                            {analysisResult && (
                                                <p className="flex items-center gap-1 text-xs font-semibold text-secondary">
                                                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                                    <span>Analisis selesai — atur harga lewat slider di bawah.</span>
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {sampleError && (
                                    <p role="alert" className="flex items-center gap-1.5 text-xs font-semibold text-error">
                                        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                                        <span>{sampleError}</span>
                                    </p>
                                )}

                                {analysisResult && (
                                    <div className="space-y-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-3.5">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <span className="text-xs font-bold text-on-surface">
                                                Skor Kelayakan AI: {analysisResult.quality_score}%
                                            </span>
                                            <span
                                                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                                    analysisResult.edibility_status ===
                                                    'inedible_compost_feed'
                                                        ? 'bg-tertiary-fixed text-on-tertiary-fixed-variant'
                                                        : 'bg-secondary-container text-on-secondary-container'
                                                }`}
                                            >
                                                {analysisResult.edibility_status ===
                                                'inedible_compost_feed'
                                                    ? 'Tidak Layak Makan (Pakan Ternak / Kompos)'
                                                    : 'Layak Makan'}
                                            </span>
                                        </div>

                                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-container">
                                            <div
                                                className={`h-full rounded-full transition-all ${
                                                    analysisResult.edibility_status ===
                                                    'inedible_compost_feed'
                                                        ? 'bg-tertiary'
                                                        : 'bg-secondary'
                                                }`}
                                                style={{ width: `${analysisResult.quality_score}%` }}
                                            />
                                        </div>

                                        {analysisResult.ai_analysis?.summary && (
                                            <p className="text-xs leading-relaxed text-on-surface-variant">
                                                {analysisResult.ai_analysis.summary}
                                            </p>
                                        )}

                                        <div className="space-y-1.5 border-t border-outline-variant/60 pt-3">
                                            <div className="flex items-center justify-between">
                                                <label
                                                    htmlFor="box-price-slider"
                                                    className="text-xs font-bold text-on-surface"
                                                >
                                                    2. Slider Harga Jual Wajar
                                                </label>
                                                <span className="text-sm font-extrabold text-primary">
                                                    {formatRupiah(Number(createForm.data.discount_price || 0))} (Hemat{' '}
                                                    {getDiscountPercent(
                                                        Number(createForm.data.original_price || 1),
                                                        Number(createForm.data.discount_price || 0),
                                                    )}
                                                    %)
                                                </span>
                                            </div>
                                            <input
                                                id="box-price-slider"
                                                type="range"
                                                min={analysisResult.suggested_price_min}
                                                max={analysisResult.suggested_price_max}
                                                step={500}
                                                value={createForm.data.discount_price}
                                                onChange={(event) =>
                                                    createForm.setData('discount_price', event.target.value)
                                                }
                                                className="h-2 w-full cursor-pointer accent-primary"
                                            />
                                            <div className="flex justify-between text-[11px] font-semibold text-muted">
                                                <span>Min: {formatRupiah(analysisResult.suggested_price_min)}</span>
                                                <span>Max: {formatRupiah(analysisResult.suggested_price_max)}</span>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <OrderScheduleFields
                                idPrefix="create"
                                dayOptions={orderDayOptions}
                                days={createForm.data.order_days}
                                startTime={createForm.data.order_start_time}
                                endTime={createForm.data.order_end_time}
                                onDaysChange={(days) => createForm.setData('order_days', days)}
                                onStartTimeChange={(v) => createForm.setData('order_start_time', v)}
                                onEndTimeChange={(v) => createForm.setData('order_end_time', v)}
                                error={createForm.errors.order_start_time || createForm.errors.order_end_time}
                            />

                            {(createForm.errors.discount_price ||
                                createForm.errors.original_price ||
                                createForm.errors.stock_available ||
                                createForm.errors.merchant_id) && (
                                <div role="alert" className="space-y-1 text-xs font-semibold text-error">
                                    {[
                                        createForm.errors.merchant_id,
                                        createForm.errors.original_price,
                                        createForm.errors.discount_price,
                                        createForm.errors.stock_available,
                                    ]
                                        .filter(Boolean)
                                        .map((err, idx) => (
                                            <p key={idx} className="flex items-center gap-1.5">
                                                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                                                <span>{err}</span>
                                            </p>
                                        ))}
                                </div>
                            )}

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setModalOpen(false)}
                                    className="min-h-[44px] rounded-xl border border-outline-variant bg-surface-container-low px-4 py-2 text-sm font-semibold text-on-surface hover:bg-surface-container-high"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={createForm.processing || !analysisResult}
                                    className="min-h-[44px] rounded-xl bg-primary-container px-5 py-2 text-sm font-semibold text-on-primary hover:bg-primary disabled:opacity-50"
                                >
                                    {createForm.processing ? 'Mengunggah...' : 'Upload & Terbitkan Paket'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit Surprise Box & Per-Product Order Schedule Modal */}
            {editingBox && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 p-4"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="edit-box-title"
                >
                    <div
                        className="fixed inset-0"
                        onClick={() => setEditingBox(null)}
                        aria-hidden="true"
                    />
                    <div className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-outline-variant bg-surface-container-lowest p-6 shadow-xl">
                        <div className="flex items-center justify-between">
                            <h2 id="edit-box-title" className="text-lg font-bold text-on-surface">
                                Edit Paket &amp; Jadwal Pesanan
                            </h2>
                            <button
                                type="button"
                                onClick={() => setEditingBox(null)}
                                aria-label="Tutup modal edit"
                                className="flex h-10 w-10 items-center justify-center rounded-xl text-on-surface-variant hover:bg-surface-container-high"
                            >
                                <X className="h-5 w-5" aria-hidden="true" />
                            </button>
                        </div>

                        <form onSubmit={handleEditSubmit} className="mt-4 space-y-4">
                            <div>
                                <label
                                    htmlFor="edit-box-title-input"
                                    className="block text-xs font-semibold text-on-surface-variant"
                                >
                                    Nama Paket
                                </label>
                                <input
                                    id="edit-box-title-input"
                                    type="text"
                                    required
                                    value={editForm.data.title}
                                    onChange={(event) => editForm.setData('title', event.target.value)}
                                    className="mt-1 min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-sm text-on-surface"
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="edit-box-description"
                                    className="block text-xs font-semibold text-on-surface-variant"
                                >
                                    Deskripsi (Opsional)
                                </label>
                                <textarea
                                    id="edit-box-description"
                                    rows={2}
                                    value={editForm.data.description}
                                    onChange={(event) =>
                                        editForm.setData('description', event.target.value)
                                    }
                                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-sm text-on-surface"
                                />
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                <div>
                                    <label
                                        htmlFor="edit-box-original-price"
                                        className="block text-xs font-semibold text-on-surface-variant"
                                    >
                                        Harga Normal
                                    </label>
                                    <input
                                        id="edit-box-original-price"
                                        type="number"
                                        min={1000}
                                        required
                                        value={editForm.data.original_price}
                                        onChange={(event) =>
                                            editForm.setData('original_price', event.target.value)
                                        }
                                        className="mt-1 min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-sm text-on-surface"
                                    />
                                </div>
                                <div>
                                    <label
                                        htmlFor="edit-box-discount-price"
                                        className="block text-xs font-semibold text-on-surface-variant"
                                    >
                                        Harga Jual
                                    </label>
                                    <input
                                        id="edit-box-discount-price"
                                        type="number"
                                        min={500}
                                        required
                                        value={editForm.data.discount_price}
                                        onChange={(event) =>
                                            editForm.setData('discount_price', event.target.value)
                                        }
                                        className="mt-1 min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-sm text-on-surface"
                                    />
                                </div>
                                <div>
                                    <label
                                        htmlFor="edit-box-stock"
                                        className="block text-xs font-semibold text-on-surface-variant"
                                    >
                                        Stok
                                    </label>
                                    <input
                                        id="edit-box-stock"
                                        type="number"
                                        min={0}
                                        max={500}
                                        required
                                        value={editForm.data.stock_available}
                                        onChange={(event) =>
                                            editForm.setData('stock_available', event.target.value)
                                        }
                                        className="mt-1 min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-sm text-on-surface"
                                    />
                                </div>
                            </div>

                            <OrderScheduleFields
                                idPrefix="edit"
                                dayOptions={orderDayOptions}
                                days={editForm.data.order_days}
                                startTime={editForm.data.order_start_time}
                                endTime={editForm.data.order_end_time}
                                onDaysChange={(days) => editForm.setData('order_days', days)}
                                onStartTimeChange={(v) => editForm.setData('order_start_time', v)}
                                onEndTimeChange={(v) => editForm.setData('order_end_time', v)}
                                error={editForm.errors.order_start_time || editForm.errors.order_end_time}
                            />

                            <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2.5">
                                <input
                                    type="checkbox"
                                    checked={editForm.data.is_active}
                                    onChange={(event) =>
                                        editForm.setData('is_active', event.target.checked)
                                    }
                                    className="h-4 w-4 accent-primary"
                                />
                                <span className="text-sm font-semibold text-on-surface">
                                    Paket aktif dan tampil ke pembeli
                                </span>
                            </label>

                            {(editForm.errors.title ||
                                editForm.errors.discount_price ||
                                editForm.errors.stock_available) && (
                                <p role="alert" className="text-xs font-semibold text-error">
                                    {editForm.errors.title ||
                                        editForm.errors.discount_price ||
                                        editForm.errors.stock_available}
                                </p>
                            )}

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setEditingBox(null)}
                                    className="min-h-[44px] rounded-xl border border-outline-variant bg-surface-container-low px-4 py-2 text-sm font-semibold text-on-surface hover:bg-surface-container-high"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={editForm.processing}
                                    className="min-h-[44px] rounded-xl bg-primary-container px-5 py-2 text-sm font-semibold text-on-primary hover:bg-primary disabled:opacity-50"
                                >
                                    {editForm.processing ? 'Menyimpan...' : 'Simpan Perubahan'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </PortalLayout>
    );
}
