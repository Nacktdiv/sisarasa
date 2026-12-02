import { router } from '@inertiajs/react';
import { MessageSquare, Send } from 'lucide-react';
import { useMemo, useState } from 'react';
import PortalLayout from '@/Layouts/PortalLayout';
import type { FeedbackCategory, FeedbackReportRow, FeedbackStatus } from '@/types/portal';

interface AdminFeedbackProps {
    reports: FeedbackReportRow[];
}

const ROLE_LABELS: Record<FeedbackReportRow['reporter_role'], string> = {
    buyer: 'Pembeli',
    driver: 'Driver',
    merchant: 'Mitra',
};

const CATEGORY_LABELS: Record<FeedbackCategory, string> = {
    bug: 'Bug Aplikasi',
    complaint: 'Keluhan Layanan',
    suggestion: 'Saran Fitur',
    fraud_report: 'Laporan Kecurangan',
    other: 'Lainnya',
};

const STATUS_BADGE: Record<FeedbackStatus, { label: string; className: string }> = {
    open: {
        label: 'Terbuka',
        className: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
    },
    in_review: {
        label: 'Ditinjau Admin',
        className: 'bg-primary-fixed text-on-primary-fixed-variant',
    },
    resolved: {
        label: 'Selesai',
        className: 'bg-secondary-container text-on-secondary-container',
    },
    dismissed: {
        label: 'Ditutup',
        className: 'bg-surface-container-high text-on-surface-variant',
    },
};

export default function AdminFeedback({ reports }: AdminFeedbackProps) {
    const [roleFilter, setRoleFilter] = useState<'all' | 'buyer' | 'driver' | 'merchant'>('all');
    const [statusFilter, setStatusFilter] = useState<'all' | FeedbackStatus>('all');
    const [draftStatus, setDraftStatus] = useState<Record<number, FeedbackStatus>>({});
    const [draftNote, setDraftNote] = useState<Record<number, string>>({});
    const [savingId, setSavingId] = useState<number | null>(null);

    const filteredReports = useMemo(() => {
        return reports.filter((item) => {
            if (roleFilter !== 'all' && item.reporter_role !== roleFilter) {
                return false;
            }
            if (statusFilter !== 'all' && item.status !== statusFilter) {
                return false;
            }
            return true;
        });
    }, [reports, roleFilter, statusFilter]);

    const handleSave = (report: FeedbackReportRow) => {
        setSavingId(report.id);
        router.patch(
            `/laporan/${report.id}`,
            {
                status: draftStatus[report.id] ?? report.status,
                admin_note: draftNote[report.id] ?? report.admin_note ?? '',
            },
            {
                preserveScroll: true,
                onFinish: () => setSavingId(null),
            },
        );
    };

    return (
        <PortalLayout title="Feedback & Laporan" sectionLabel="Pengawasan Admin">
            <section className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 sm:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                    <div>
                        <span className="inline-flex items-center gap-2 rounded-full bg-secondary-container/70 px-3 py-1 text-xs font-bold text-on-secondary-container">
                            PUSAT MASUKAN &amp; PELAPORAN
                        </span>
                        <h1 className="mt-2 text-2xl font-bold tracking-tight text-on-surface">
                            Feedback &amp; Laporan Lintas Peran
                        </h1>
                        <p className="mt-1 text-sm text-on-surface-variant">
                            Kelola laporan dari pembeli, driver pengantar, dan mitra UMKM secara terpusat.
                        </p>
                    </div>
                    <span className="rounded-full bg-surface-container px-3.5 py-1.5 text-xs font-bold text-on-surface">
                        {reports.filter((r) => r.status === 'open').length} Laporan Baru
                    </span>
                </div>

                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap gap-2">
                        {(['all', 'buyer', 'driver', 'merchant'] as const).map((role) => {
                            const active = roleFilter === role;
                            return (
                                <button
                                    key={role}
                                    type="button"
                                    onClick={() => setRoleFilter(role)}
                                    className={`min-h-[40px] rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                                        active
                                            ? 'bg-primary-container text-on-primary'
                                            : 'border border-outline-variant bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high'
                                    }`}
                                >
                                    {role === 'all' ? 'Semua Peran' : ROLE_LABELS[role]}
                                </button>
                            );
                        })}
                    </div>

                    <select
                        aria-label="Filter status laporan"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value as 'all' | FeedbackStatus)}
                        className="min-h-[44px] rounded-xl border border-outline-variant bg-surface-container-low px-3 text-xs font-semibold text-on-surface"
                    >
                        <option value="all">Semua Status</option>
                        <option value="open">Terbuka</option>
                        <option value="in_review">Ditinjau Admin</option>
                        <option value="resolved">Selesai</option>
                        <option value="dismissed">Ditutup</option>
                    </select>
                </div>
            </section>

            {filteredReports.length === 0 ? (
                <section className="rounded-2xl border border-dashed border-outline-variant bg-surface-container-lowest p-8 text-center">
                    <MessageSquare className="mx-auto h-8 w-8 text-muted" aria-hidden="true" />
                    <p className="mt-3 text-base font-bold text-on-surface">
                        Belum ada feedback atau laporan yang sesuai filter
                    </p>
                    <p className="mt-1 text-sm text-on-surface-variant">
                        Masukan dari aplikasi Pembeli, Driver, dan Portal Mitra akan masuk ke daftar ini.
                    </p>
                </section>
            ) : (
                <section className="space-y-4">
                    {filteredReports.map((report) => {
                        const statusMeta = STATUS_BADGE[report.status];
                        const currentStatus = draftStatus[report.id] ?? report.status;
                        const currentNote = draftNote[report.id] ?? report.admin_note ?? '';
                        const isSaving = savingId === report.id;

                        return (
                            <article
                                key={report.id}
                                className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5"
                            >
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="rounded-full bg-surface-container-highest px-2.5 py-0.5 text-xs font-bold text-on-surface">
                                                {ROLE_LABELS[report.reporter_role]}
                                            </span>
                                            <span className="rounded-full bg-surface-container px-2.5 py-0.5 text-xs font-semibold text-on-surface-variant">
                                                {CATEGORY_LABELS[report.category] ?? report.category}
                                            </span>
                                            <span
                                                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusMeta.className}`}
                                            >
                                                {statusMeta.label}
                                            </span>
                                            {report.order_qr_token && (
                                                <span className="font-mono text-xs font-bold text-primary">
                                                    Order {report.order_qr_token}
                                                </span>
                                            )}
                                        </div>
                                        <h2 className="text-base font-bold text-on-surface">
                                            {report.subject}
                                        </h2>
                                        <p className="text-xs text-muted">
                                            Oleh {report.reporter_name ?? 'Pengguna'}
                                            {report.reporter_email ? ` (${report.reporter_email})` : ''}
                                            {report.reporter_phone ? ` · ${report.reporter_phone}` : ''}
                                        </p>
                                    </div>
                                </div>

                                <p className="mt-3 rounded-xl border border-outline-variant/60 bg-surface-container-low p-3.5 text-sm leading-relaxed text-on-surface">
                                    {report.message}
                                </p>

                                <div className="mt-4 grid gap-3 sm:grid-cols-12 sm:items-end">
                                    <div className="sm:col-span-3">
                                        <label
                                            htmlFor={`status-${report.id}`}
                                            className="block text-xs font-semibold text-on-surface-variant"
                                        >
                                            Status Tindak Lanjut
                                        </label>
                                        <select
                                            id={`status-${report.id}`}
                                            value={currentStatus}
                                            onChange={(e) =>
                                                setDraftStatus((prev) => ({
                                                    ...prev,
                                                    [report.id]: e.target.value as FeedbackStatus,
                                                }))
                                            }
                                            className="mt-1 min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 text-sm text-on-surface"
                                        >
                                            <option value="open">Terbuka</option>
                                            <option value="in_review">Ditinjau Admin</option>
                                            <option value="resolved">Selesai</option>
                                            <option value="dismissed">Ditutup</option>
                                        </select>
                                    </div>

                                    <div className="sm:col-span-7">
                                        <label
                                            htmlFor={`note-${report.id}`}
                                            className="block text-xs font-semibold text-on-surface-variant"
                                        >
                                            Catatan Tanggapan Admin
                                        </label>
                                        <input
                                            id={`note-${report.id}`}
                                            type="text"
                                            value={currentNote}
                                            maxLength={1000}
                                            placeholder="Tulis tindak lanjut atau tanggapan resmi Admin..."
                                            onChange={(e) =>
                                                setDraftNote((prev) => ({
                                                    ...prev,
                                                    [report.id]: e.target.value,
                                                }))
                                            }
                                            className="mt-1 min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 text-sm text-on-surface"
                                        />
                                    </div>

                                    <div className="sm:col-span-2">
                                        <button
                                            type="button"
                                            disabled={isSaving}
                                            onClick={() => handleSave(report)}
                                            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-primary-container px-4 py-2 text-xs font-semibold text-on-primary hover:bg-primary disabled:opacity-50"
                                        >
                                            <Send className="h-3.5 w-3.5" aria-hidden="true" />
                                            <span>{isSaving ? 'Menyimpan...' : 'Simpan'}</span>
                                        </button>
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </section>
            )}
        </PortalLayout>
    );
}
