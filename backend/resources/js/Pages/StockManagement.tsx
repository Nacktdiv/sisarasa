import { router, useForm } from '@inertiajs/react';
import {
    AlertCircle,
    Minus,
    Package,
    Plus,
    Search,
    Trash2,
    X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import PortalLayout from '@/Layouts/PortalLayout';
import { formatRupiah, getDiscountPercent } from '@/lib/format';
import type { StockBoxRow } from '@/types/portal';

interface MerchantOption {
    id: number;
    store_name: string;
}

interface StockManagementProps {
    boxes: StockBoxRow[];
    merchants: MerchantOption[];
}

export default function StockManagement({ boxes, merchants }: StockManagementProps) {
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
    const [busyBoxId, setBusyBoxId] = useState<number | null>(null);
    const [modalOpen, setModalOpen] = useState(false);

    const createForm = useForm({
        merchant_id: merchants[0]?.id ? String(merchants[0].id) : '',
        title: '',
        description: '',
        original_price: '45000',
        discount_price: '18000',
        stock_available: '4',
        is_active: true,
    });

    useEffect(() => {
        if (!modalOpen) {
            return;
        }
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setModalOpen(false);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [modalOpen]);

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

    const handleCreateSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        createForm.post('/stok', {
            preserveScroll: true,
            onSuccess: () => {
                setModalOpen(false);
                createForm.reset('title', 'description');
            },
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

                        return (
                            <article
                                key={box.id}
                                className="flex flex-col justify-between rounded-2xl border border-outline-variant bg-surface-container-lowest p-5"
                            >
                                <div>
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <p className="text-xs font-semibold text-secondary">
                                                {box.merchant_name}
                                            </p>
                                            <h2 className="mt-0.5 text-lg font-bold text-on-surface">
                                                {box.title}
                                            </h2>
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

                                    {box.description && (
                                        <p className="mt-2 text-sm text-on-surface-variant">
                                            {box.description}
                                        </p>
                                    )}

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
                    <div className="relative z-10 w-full max-w-lg rounded-2xl border border-outline-variant bg-surface-container-lowest p-6 shadow-xl">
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

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
                                        onChange={(event) =>
                                            createForm.setData('original_price', event.target.value)
                                        }
                                        className="mt-1 min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-sm text-on-surface"
                                    />
                                </div>
                                <div>
                                    <label
                                        htmlFor="box-discount-price"
                                        className="block text-xs font-semibold text-on-surface-variant"
                                    >
                                        Harga Rescue (Rp)
                                    </label>
                                    <input
                                        id="box-discount-price"
                                        type="number"
                                        min={500}
                                        step={500}
                                        required
                                        value={createForm.data.discount_price}
                                        onChange={(event) =>
                                            createForm.setData('discount_price', event.target.value)
                                        }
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
                                    disabled={createForm.processing}
                                    className="min-h-[44px] rounded-xl bg-primary-container px-5 py-2 text-sm font-semibold text-on-primary hover:bg-primary disabled:opacity-60"
                                >
                                    {createForm.processing ? 'Menyimpan...' : 'Simpan Paket'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </PortalLayout>
    );
}
