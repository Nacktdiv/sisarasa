import { useForm } from '@inertiajs/react';
import {
    AlertCircle,
    FileText,
    Search,
    ShieldCheck,
    Store,
    X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import PortalLayout from '@/Layouts/PortalLayout';
import { formatPickupWindow, getHalalBadge } from '@/lib/format';
import type { HalalStatus, MerchantRow, RegisteredAccountsSummary } from '@/types/portal';

interface MerchantVerificationProps {
    merchants: MerchantRow[];
    registeredAccounts?: RegisteredAccountsSummary;
}

export default function MerchantVerification({
    merchants,
    registeredAccounts,
}: MerchantVerificationProps) {
    const [searchQuery, setSearchQuery] = useState('');
    const [halalFilter, setHalalFilter] = useState<'all' | HalalStatus>('all');
    const [editingMerchant, setEditingMerchant] = useState<MerchantRow | null>(null);

    const editForm = useForm<{
        halal_status: HalalStatus;
        halal_cert_number: string;
        halal_cert_document: File | null;
        is_active: boolean;
    }>({
        halal_status: 'self_declare',
        halal_cert_number: '',
        halal_cert_document: null,
        is_active: true,
    });

    useEffect(() => {
        if (!editingMerchant) {
            return;
        }
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setEditingMerchant(null);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [editingMerchant]);

    const openEditModal = (merchant: MerchantRow) => {
        editForm.setData({
            halal_status: merchant.halal_status,
            halal_cert_number: merchant.halal_cert_number ?? '',
            halal_cert_document: null,
            is_active: merchant.is_active,
        });
        editForm.clearErrors();
        setEditingMerchant(merchant);
    };

    const handleSubmitUpdate = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!editingMerchant) {
            return;
        }
        // Send POST + _method=patch with forceFormData so PHP parses uploaded files cleanly.
        editForm.transform((data) => ({
            ...data,
            _method: 'patch',
        }));
        editForm.post(`/kemitraan/${editingMerchant.id}/halal`, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => setEditingMerchant(null),
        });
    };

    const filteredMerchants = useMemo(() => {
        const needle = searchQuery.trim().toLowerCase();
        return merchants.filter((merchant) => {
            if (halalFilter !== 'all' && merchant.halal_status !== halalFilter) {
                return false;
            }
            if (!needle) {
                return true;
            }
            return (
                merchant.store_name.toLowerCase().includes(needle) ||
                (merchant.address ?? '').toLowerCase().includes(needle) ||
                merchant.owner_name.toLowerCase().includes(needle)
            );
        });
    }, [merchants, searchQuery, halalFilter]);

    const verifiedCount = useMemo(
        () => merchants.filter((m) => m.halal_status === 'verified_mui').length,
        [merchants],
    );
    const activeCount = useMemo(
        () => merchants.filter((m) => m.is_active).length,
        [merchants],
    );

    return (
        <PortalLayout title="Verifikasi Mitra & Halal" sectionLabel="Super Admin">
            {/* Header & Real Verification Summary */}
            <section className="flex flex-col justify-between gap-4 rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 sm:flex-row sm:items-end sm:p-6">
                <div className="space-y-1.5">
                    <span className="inline-flex items-center gap-2 rounded-full bg-secondary-container/70 px-3 py-1 text-xs font-bold text-on-secondary-container">
                        <span className="h-2 w-2 rounded-full bg-secondary" aria-hidden="true" />
                        VERIFIKASI HALAL &amp; KEMITRAAN
                    </span>
                    <h1 className="text-2xl font-bold tracking-tight text-on-surface sm:text-3xl">
                        Verifikasi Kemitraan &amp; Status Halal
                    </h1>
                    <p className="text-sm text-on-surface-variant">
                        Kelola status aktif outlet UMKM dan verifikasi nomor sertifikat halal MUI/BPJPH.
                    </p>
                </div>

                <div className="flex flex-wrap gap-3">
                    <div className="rounded-xl border border-outline-variant bg-surface-container-low px-4 py-2.5">
                        <p className="text-xs font-medium text-muted">Outlet Aktif</p>
                        <p className="text-lg font-bold text-on-surface">
                            {activeCount} / {merchants.length}
                        </p>
                    </div>
                    <div className="rounded-xl border border-outline-variant bg-surface-container-low px-4 py-2.5">
                        <p className="text-xs font-medium text-muted">Verified Halal</p>
                        <p className="text-lg font-bold text-secondary">{verifiedCount}</p>
                    </div>
                </div>
            </section>

            {registeredAccounts && (
                <section className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-base font-bold text-on-surface">
                                Pantauan Pendaftaran Akun Platform
                            </h2>
                            <p className="text-xs text-on-surface-variant">
                                Ringkasan registrasi Pembeli, Driver pengantar, dan Mitra UMKM terdaftar.
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2 text-xs font-bold">
                            <span className="rounded-full bg-surface-container px-3 py-1 text-on-surface">
                                Pembeli: {registeredAccounts.buyers_count}
                            </span>
                            <span className="rounded-full bg-surface-container px-3 py-1 text-on-surface">
                                Driver: {registeredAccounts.drivers_count}
                            </span>
                            <span className="rounded-full bg-secondary-container px-3 py-1 text-on-secondary-container">
                                Mitra: {registeredAccounts.merchants_count}
                            </span>
                        </div>
                    </div>

                    {registeredAccounts.accounts.length > 0 && (
                        <div className="mt-4 overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead>
                                    <tr className="border-b border-outline-variant bg-surface-container-low text-muted">
                                        <th className="px-3 py-2 font-semibold">Nama</th>
                                        <th className="px-3 py-2 font-semibold">Peran</th>
                                        <th className="px-3 py-2 font-semibold">Email / Telepon</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-outline-variant/60">
                                    {registeredAccounts.accounts.slice(0, 8).map((account) => (
                                        <tr key={account.id}>
                                            <td className="px-3 py-2 font-semibold text-on-surface">
                                                {account.name}
                                            </td>
                                            <td className="px-3 py-2">
                                                <span className="rounded-full bg-surface-container-high px-2 py-0.5 font-semibold text-on-surface-variant">
                                                    {account.role}
                                                </span>
                                            </td>
                                            <td className="px-3 py-2 text-on-surface-variant">
                                                {account.email ?? account.phone ?? '-'}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            )}

            {/* Filter Controls */}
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
                        aria-label="Cari outlet, pemilik, atau alamat"
                        placeholder="Cari outlet, pemilik, atau alamat..."
                        className="min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low py-2 pr-4 pl-10 text-sm text-on-surface placeholder:text-muted focus:border-primary focus:bg-surface-container-lowest"
                    />
                </div>

                <div className="flex flex-wrap gap-2" role="group" aria-label="Filter status halal">
                    {(
                        [
                            { id: 'all', label: 'Semua' },
                            { id: 'verified_mui', label: 'Verified Halal' },
                            { id: 'self_declare', label: 'Muslim-Friendly' },
                            { id: 'non_halal', label: 'Non-Halal' },
                        ] as const
                    ).map((item) => {
                        const active = halalFilter === item.id;
                        return (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => setHalalFilter(item.id)}
                                className={`min-h-[40px] rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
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

            {/* Merchants Table */}
            {merchants.length === 0 ? (
                <section className="rounded-2xl border border-dashed border-outline-variant bg-surface-container-lowest p-8 text-center">
                    <Store className="mx-auto h-8 w-8 text-muted" aria-hidden="true" />
                    <h2 className="mt-3 text-base font-bold text-on-surface">
                        Belum ada mitra UMKM terdaftar
                    </h2>
                    <p className="mt-1 text-sm text-on-surface-variant">
                        Mitra yang mendaftar atau dibuat melalui seeder akan tampil di tabel ini untuk diverifikasi.
                    </p>
                </section>
            ) : filteredMerchants.length === 0 ? (
                <section className="rounded-2xl border border-dashed border-outline-variant bg-surface-container-lowest p-8 text-center">
                    <h2 className="text-base font-bold text-on-surface">
                        Tidak ada mitra yang sesuai filter
                    </h2>
                    <button
                        type="button"
                        onClick={() => {
                            setSearchQuery('');
                            setHalalFilter('all');
                        }}
                        className="mt-3 inline-flex min-h-[40px] items-center rounded-full border border-outline-variant bg-surface-container-low px-4 py-2 text-xs font-semibold text-on-surface hover:bg-surface-container-high"
                    >
                        Reset Filter
                    </button>
                </section>
            ) : (
                <section className="overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-lowest">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead>
                                <tr className="border-b border-outline-variant bg-surface-container-low text-xs font-semibold text-muted">
                                    <th className="px-5 py-3.5">Outlet &amp; Alamat</th>
                                    <th className="px-4 py-3.5">Status Halal &amp; Sertifikat</th>
                                    <th className="px-4 py-3.5">Jam Pick-Up</th>
                                    <th className="px-4 py-3.5">Status Outlet</th>
                                    <th className="px-5 py-3.5 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-outline-variant/60">
                                {filteredMerchants.map((merchant) => {
                                    const badge = getHalalBadge(merchant.halal_status);
                                    return (
                                        <tr key={merchant.id} className="hover:bg-surface-container-low/50">
                                            <td className="px-5 py-4">
                                                <p className="font-bold text-on-surface">
                                                    {merchant.store_name}
                                                </p>
                                                <p className="text-xs text-on-surface-variant">
                                                    {merchant.address ?? 'Alamat belum diisi'}
                                                </p>
                                                <p className="mt-0.5 text-xs text-muted">
                                                    Pemilik: {merchant.owner_name} ({merchant.surprise_boxes_count} paket)
                                                </p>
                                            </td>
                                            <td className="px-4 py-4">
                                                <span
                                                    className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
                                                >
                                                    {badge.label}
                                                </span>
                                                <p className="mt-1 font-mono text-xs text-on-surface-variant">
                                                    {merchant.halal_cert_number || 'Tanpa nomor sertifikat'}
                                                </p>
                                                {merchant.halal_cert_document_url &&
                                                    (merchant.halal_cert_document_url.startsWith('/') ||
                                                        merchant.halal_cert_document_url.startsWith('https://')) && (
                                                        <a
                                                            href={merchant.halal_cert_document_url}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-primary underline hover:opacity-80"
                                                        >
                                                            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                                                            <span>Lihat Dokumen</span>
                                                        </a>
                                                    )}
                                            </td>
                                            <td className="px-4 py-4 text-xs font-semibold text-on-surface">
                                                {formatPickupWindow(
                                                    merchant.pickup_start_time,
                                                    merchant.pickup_end_time,
                                                )}
                                            </td>
                                            <td className="px-4 py-4">
                                                <span
                                                    className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                                        merchant.is_active
                                                            ? 'bg-secondary-container text-on-secondary-container'
                                                            : 'bg-surface-container-high text-on-surface-variant'
                                                    }`}
                                                >
                                                    {merchant.is_active ? 'Aktif' : 'Nonaktif'}
                                                </span>
                                            </td>
                                            <td className="px-5 py-4 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => openEditModal(merchant)}
                                                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2 text-xs font-semibold text-on-surface hover:bg-surface-container-high"
                                                >
                                                    <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                                                    <span>Perbarui</span>
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}

            {/* Edit Halal & Active Modal */}
            {editingMerchant && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 p-4"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="edit-merchant-title"
                >
                    <div
                        className="fixed inset-0"
                        onClick={() => setEditingMerchant(null)}
                        aria-hidden="true"
                    />
                    <div className="relative z-10 w-full max-w-md rounded-2xl border border-outline-variant bg-surface-container-lowest p-6 shadow-xl">
                        <div className="flex items-center justify-between">
                            <div>
                                <h2
                                    id="edit-merchant-title"
                                    className="text-lg font-bold text-on-surface"
                                >
                                    Verifikasi Mitra UMKM
                                </h2>
                                <p className="text-xs text-on-surface-variant">
                                    {editingMerchant.store_name}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setEditingMerchant(null)}
                                aria-label="Tutup dialog verifikasi"
                                className="flex h-10 w-10 items-center justify-center rounded-xl text-on-surface-variant hover:bg-surface-container-high"
                            >
                                <X className="h-5 w-5" aria-hidden="true" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmitUpdate} className="mt-4 space-y-4">
                            <div>
                                <label
                                    htmlFor="halal-status-select"
                                    className="block text-xs font-semibold text-on-surface-variant"
                                >
                                    Status Sertifikasi Halal
                                </label>
                                <select
                                    id="halal-status-select"
                                    value={editForm.data.halal_status}
                                    onChange={(event) =>
                                        editForm.setData(
                                            'halal_status',
                                            event.target.value as HalalStatus,
                                        )
                                    }
                                    className="mt-1 min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-sm text-on-surface"
                                >
                                    <option value="verified_mui">Verified Halal (MUI/BPJPH)</option>
                                    <option value="self_declare">Muslim-Friendly (Self-Declare)</option>
                                    <option value="non_halal">Non-Halal</option>
                                </select>
                            </div>

                            <div>
                                <label
                                    htmlFor="halal-cert-input"
                                    className="block text-xs font-semibold text-on-surface-variant"
                                >
                                    Nomor Sertifikat Halal MUI/BPJPH
                                </label>
                                <input
                                    id="halal-cert-input"
                                    type="text"
                                    value={editForm.data.halal_cert_number}
                                    onChange={(event) =>
                                        editForm.setData('halal_cert_number', event.target.value)
                                    }
                                    placeholder="Contoh: ID35110000123450126"
                                    className="mt-1 min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 font-mono text-sm text-on-surface placeholder:font-sans placeholder:text-muted"
                                />
                                {editForm.errors.halal_cert_number && (
                                    <p
                                        role="alert"
                                        className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-error"
                                    >
                                        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                                        {editForm.errors.halal_cert_number}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label
                                    htmlFor="halal-cert-doc"
                                    className="block text-xs font-semibold text-on-surface-variant"
                                >
                                    Dokumen Sertifikat Halal (PDF/JPG/PNG, opsional)
                                </label>
                                <input
                                    id="halal-cert-doc"
                                    type="file"
                                    accept=".pdf,.jpg,.jpeg,.png"
                                    onChange={(event) =>
                                        editForm.setData(
                                            'halal_cert_document',
                                            event.target.files?.[0] ?? null,
                                        )
                                    }
                                    className="mt-1 block w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-xs text-on-surface file:mr-3 file:rounded-lg file:border-0 file:bg-primary-container file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-on-primary"
                                />
                                {editForm.errors.halal_cert_document && (
                                    <p
                                        role="alert"
                                        className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-error"
                                    >
                                        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                                        {editForm.errors.halal_cert_document}
                                    </p>
                                )}
                            </div>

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
                                    Izinkan outlet tampil &amp; berjualan di aplikasi
                                </span>
                            </label>

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setEditingMerchant(null)}
                                    className="min-h-[44px] rounded-xl border border-outline-variant bg-surface-container-low px-4 py-2 text-sm font-semibold text-on-surface hover:bg-surface-container-high"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={editForm.processing}
                                    className="min-h-[44px] rounded-xl bg-primary-container px-5 py-2 text-sm font-semibold text-on-primary hover:bg-primary disabled:opacity-60"
                                >
                                    {editForm.processing ? 'Menyimpan...' : 'Simpan Verifikasi'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </PortalLayout>
    );
}
