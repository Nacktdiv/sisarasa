import { useForm } from '@inertiajs/react';
import { AlertCircle, MessageSquare, Send } from 'lucide-react';
import { type FormEvent } from 'react';
import PortalLayout from '@/Layouts/PortalLayout';
import type { FeedbackCategory, FeedbackReportRow } from '@/types/portal';

interface MerchantFeedbackProps {
    reports: FeedbackReportRow[];
}

const STATUS_BADGE: Record<FeedbackReportRow['status'], { label: string; className: string }> = {
    open: {
        label: 'Menunggu Admin',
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

export default function MerchantFeedback({ reports }: MerchantFeedbackProps) {
    const form = useForm<{
        category: FeedbackCategory;
        subject: string;
        message: string;
    }>({
        category: 'bug',
        subject: '',
        message: '',
    });

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        form.post('/laporan-mitra', {
            preserveScroll: true,
            onSuccess: () => form.reset('subject', 'message'),
        });
    };

    return (
        <PortalLayout title="Bantuan & Laporan" sectionLabel="Operasional Mitra">
            <section className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 sm:p-6">
                <h1 className="text-2xl font-bold tracking-tight text-on-surface">
                    Kirim Feedback atau Laporan ke Admin
                </h1>
                <p className="mt-1 text-sm text-on-surface-variant">
                    Laporkan kendala teknis, ketidaksesuaian sistem, atau masukan peningkatan layanan SisaRasa.
                </p>

                <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <label
                                htmlFor="mitra-category"
                                className="block text-xs font-semibold text-on-surface-variant"
                            >
                                Kategori Laporan
                            </label>
                            <select
                                id="mitra-category"
                                value={form.data.category}
                                onChange={(e) =>
                                    form.setData('category', e.target.value as FeedbackCategory)
                                }
                                className="mt-1 min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 text-sm text-on-surface"
                            >
                                <option value="bug">Bug / Error Aplikasi</option>
                                <option value="complaint">Keluhan Operasional / Kurir</option>
                                <option value="fraud_report">Laporan Indikasi Kecurangan</option>
                                <option value="suggestion">Saran Peningkatan Layanan</option>
                                <option value="other">Lainnya</option>
                            </select>
                        </div>

                        <div>
                            <label
                                htmlFor="mitra-subject"
                                className="block text-xs font-semibold text-on-surface-variant"
                            >
                                Judul Singkat
                            </label>
                            <input
                                id="mitra-subject"
                                type="text"
                                value={form.data.subject}
                                onChange={(e) => form.setData('subject', e.target.value)}
                                placeholder="Misal: Kendala pickup driver atau verifikasi akun"
                                maxLength={140}
                                className="mt-1 min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 text-sm text-on-surface"
                            />
                            {form.errors.subject && (
                                <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-error">
                                    <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                    {form.errors.subject}
                                </p>
                            )}
                        </div>
                    </div>

                    <div>
                        <label
                            htmlFor="mitra-message"
                            className="block text-xs font-semibold text-on-surface-variant"
                        >
                            Detail Pesan
                        </label>
                        <textarea
                            id="mitra-message"
                            rows={4}
                            value={form.data.message}
                            onChange={(e) => form.setData('message', e.target.value)}
                            maxLength={2000}
                            placeholder="Jelaskan kronologi kendala atau saran Anda secara lengkap..."
                            className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container-low p-3 text-sm text-on-surface"
                        />
                        {form.errors.message && (
                            <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-error">
                                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                {form.errors.message}
                            </p>
                        )}
                    </div>

                    <button
                        type="submit"
                        disabled={form.processing}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary-container px-5 py-2.5 text-sm font-semibold text-on-primary hover:bg-primary disabled:opacity-60"
                    >
                        <Send className="h-4 w-4" aria-hidden="true" />
                        <span>{form.processing ? 'Mengirim...' : 'Kirim ke Admin SisaRasa'}</span>
                    </button>
                </form>
            </section>

            <section className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 sm:p-6">
                <h2 className="text-base font-bold text-on-surface">
                    Riwayat Laporan Outlet Anda ({reports.length})
                </h2>

                {reports.length === 0 ? (
                    <div className="mt-4 rounded-xl border border-dashed border-outline-variant bg-surface-container-low p-6 text-center">
                        <MessageSquare className="mx-auto h-7 w-7 text-muted" aria-hidden="true" />
                        <p className="mt-2 text-sm font-semibold text-on-surface">
                            Belum ada laporan yang dikirim
                        </p>
                    </div>
                ) : (
                    <ul className="mt-4 space-y-3">
                        {reports.map((report) => {
                            const badge = STATUS_BADGE[report.status];
                            return (
                                <li
                                    key={report.id}
                                    className="rounded-xl border border-outline-variant bg-surface-container-low p-4"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <p className="text-sm font-bold text-on-surface">
                                            {report.subject}
                                        </p>
                                        <span
                                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
                                        >
                                            {badge.label}
                                        </span>
                                    </div>
                                    <p className="mt-1.5 text-xs text-on-surface-variant">
                                        {report.message}
                                    </p>
                                    {report.admin_note && (
                                        <div className="mt-2 rounded-lg border border-outline-variant/60 bg-surface-container-lowest p-2.5">
                                            <p className="text-xs font-semibold text-primary">
                                                Tanggapan Admin: {report.admin_note}
                                            </p>
                                        </div>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>
        </PortalLayout>
    );
}
