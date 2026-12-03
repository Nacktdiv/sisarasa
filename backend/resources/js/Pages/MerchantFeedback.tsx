import { useForm } from '@inertiajs/react';
import { AlertCircle, MessageSquare, Send } from 'lucide-react';
import { type FormEvent } from 'react';
import {
    Badge,
    BadgeText,
    Button,
    ButtonSpinner,
    ButtonText,
    Card,
    Heading,
    InputField,
    Select,
    Textarea,
} from '@/Components/ui';
import PortalLayout from '@/Layouts/PortalLayout';
import type { FeedbackCategory, FeedbackReportRow } from '@/types/portal';

interface MerchantFeedbackProps {
    reports: FeedbackReportRow[];
}

const STATUS_BADGE: Record<
    FeedbackReportRow['status'],
    { label: string; variant: 'warning' | 'info' | 'success' | 'muted' }
> = {
    open: {
        label: 'Menunggu Admin',
        variant: 'warning',
    },
    in_review: {
        label: 'Ditinjau Admin',
        variant: 'info',
    },
    resolved: {
        label: 'Selesai',
        variant: 'success',
    },
    dismissed: {
        label: 'Ditutup',
        variant: 'muted',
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
            <Card as="section">
                <Heading as="h1" size="2xl">
                    Kirim Feedback atau Laporan ke Admin
                </Heading>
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
                            <Select
                                id="mitra-category"
                                value={form.data.category}
                                onChange={(e) =>
                                    form.setData('category', e.target.value as FeedbackCategory)
                                }
                                className="mt-1"
                            >
                                <option value="bug">Bug / Error Aplikasi</option>
                                <option value="complaint">Keluhan Operasional / Kurir</option>
                                <option value="fraud_report">Laporan Indikasi Kecurangan</option>
                                <option value="suggestion">Saran Peningkatan Layanan</option>
                                <option value="other">Lainnya</option>
                            </Select>
                        </div>

                        <div>
                            <label
                                htmlFor="mitra-subject"
                                className="block text-xs font-semibold text-on-surface-variant"
                            >
                                Judul Singkat
                            </label>
                            <InputField
                                id="mitra-subject"
                                type="text"
                                value={form.data.subject}
                                onChange={(e) => form.setData('subject', e.target.value)}
                                placeholder="Misal: Kendala pickup driver atau verifikasi akun"
                                maxLength={140}
                                className="mt-1"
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
                        <Textarea
                            id="mitra-message"
                            rows={4}
                            value={form.data.message}
                            onChange={(e) => form.setData('message', e.target.value)}
                            maxLength={2000}
                            placeholder="Jelaskan kronologi kendala atau saran Anda secara lengkap..."
                            className="mt-1"
                        />
                        {form.errors.message && (
                            <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-error">
                                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                {form.errors.message}
                            </p>
                        )}
                    </div>

                    <Button type="submit" disabled={form.processing}>
                        {form.processing ? (
                            <ButtonSpinner />
                        ) : (
                            <Send className="h-4 w-4" aria-hidden="true" />
                        )}
                        <ButtonText>
                            {form.processing ? 'Mengirim...' : 'Kirim ke Admin SisaRasa'}
                        </ButtonText>
                    </Button>
                </form>
            </Card>

            <Card as="section">
                <Heading as="h2" size="md">
                    Riwayat Laporan Outlet Anda ({reports.length})
                </Heading>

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
                                        <Badge variant={badge.variant}>
                                            <BadgeText>{badge.label}</BadgeText>
                                        </Badge>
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
            </Card>
        </PortalLayout>
    );
}
