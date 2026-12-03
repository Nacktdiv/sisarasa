import { router } from '@inertiajs/react';
import { MessageSquare, Send } from 'lucide-react';
import { useMemo, useState } from 'react';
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
} from '@/Components/ui';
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

const STATUS_BADGE: Record<
    FeedbackStatus,
    { label: string; variant: 'warning' | 'info' | 'success' | 'muted' }
> = {
    open: {
        label: 'Terbuka',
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
            <Card as="section">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                    <div>
                        <Badge variant="success">
                            <BadgeText>PUSAT MASUKAN &amp; PELAPORAN</BadgeText>
                        </Badge>
                        <Heading as="h1" size="2xl" className="mt-2">
                            Feedback &amp; Laporan Lintas Peran
                        </Heading>
                        <p className="mt-1 text-sm text-on-surface-variant">
                            Kelola laporan dari pembeli, driver pengantar, dan mitra UMKM secara terpusat.
                        </p>
                    </div>
                    <Badge variant="muted" className="px-3.5 py-1.5 font-bold">
                        <BadgeText>{reports.filter((r) => r.status === 'open').length} Laporan Baru</BadgeText>
                    </Badge>
                </div>

                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap gap-2">
                        {(['all', 'buyer', 'driver', 'merchant'] as const).map((role) => {
                            const active = roleFilter === role;
                            return (
                                <Button
                                    key={role}
                                    type="button"
                                    size="sm"
                                    variant={active ? 'default' : 'outline'}
                                    onClick={() => setRoleFilter(role)}
                                    className="min-h-[40px]"
                                >
                                    <ButtonText>
                                        {role === 'all' ? 'Semua Peran' : ROLE_LABELS[role]}
                                    </ButtonText>
                                </Button>
                            );
                        })}
                    </div>

                    <Select
                        aria-label="Filter status laporan"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value as 'all' | FeedbackStatus)}
                        className="w-auto text-xs font-semibold"
                    >
                        <option value="all">Semua Status</option>
                        <option value="open">Terbuka</option>
                        <option value="in_review">Ditinjau Admin</option>
                        <option value="resolved">Selesai</option>
                        <option value="dismissed">Ditutup</option>
                    </Select>
                </div>
            </Card>

            {filteredReports.length === 0 ? (
                <Card as="section" className="border-dashed p-8 text-center">
                    <MessageSquare className="mx-auto h-8 w-8 text-muted" aria-hidden="true" />
                    <p className="mt-3 text-base font-bold text-on-surface">
                        Belum ada feedback atau laporan yang sesuai filter
                    </p>
                    <p className="mt-1 text-sm text-on-surface-variant">
                        Masukan dari aplikasi Pembeli, Driver, dan Portal Mitra akan masuk ke daftar ini.
                    </p>
                </Card>
            ) : (
                <section className="space-y-4">
                    {filteredReports.map((report) => {
                        const statusMeta = STATUS_BADGE[report.status];
                        const currentStatus = draftStatus[report.id] ?? report.status;
                        const currentNote = draftNote[report.id] ?? report.admin_note ?? '';
                        const isSaving = savingId === report.id;

                        return (
                            <Card as="article" key={report.id} className="p-5">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Badge variant="muted">
                                                <BadgeText>{ROLE_LABELS[report.reporter_role]}</BadgeText>
                                            </Badge>
                                            <Badge variant="outline">
                                                <BadgeText>
                                                    {CATEGORY_LABELS[report.category] ?? report.category}
                                                </BadgeText>
                                            </Badge>
                                            <Badge variant={statusMeta.variant}>
                                                <BadgeText>{statusMeta.label}</BadgeText>
                                            </Badge>
                                            {report.order_qr_token && (
                                                <span className="font-mono text-xs font-bold text-primary">
                                                    Order {report.order_qr_token}
                                                </span>
                                            )}
                                        </div>
                                        <Heading as="h2" size="md">
                                            {report.subject}
                                        </Heading>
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
                                        <Select
                                            id={`status-${report.id}`}
                                            value={currentStatus}
                                            onChange={(e) =>
                                                setDraftStatus((prev) => ({
                                                    ...prev,
                                                    [report.id]: e.target.value as FeedbackStatus,
                                                }))
                                            }
                                            className="mt-1"
                                        >
                                            <option value="open">Terbuka</option>
                                            <option value="in_review">Ditinjau Admin</option>
                                            <option value="resolved">Selesai</option>
                                            <option value="dismissed">Ditutup</option>
                                        </Select>
                                    </div>

                                    <div className="sm:col-span-7">
                                        <label
                                            htmlFor={`note-${report.id}`}
                                            className="block text-xs font-semibold text-on-surface-variant"
                                        >
                                            Catatan Tanggapan Admin
                                        </label>
                                        <InputField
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
                                            className="mt-1"
                                        />
                                    </div>

                                    <div className="sm:col-span-2">
                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={isSaving}
                                            onClick={() => handleSave(report)}
                                            className="min-h-[44px] w-full rounded-xl"
                                        >
                                            {isSaving ? (
                                                <ButtonSpinner />
                                            ) : (
                                                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                                            )}
                                            <ButtonText>
                                                {isSaving ? 'Menyimpan...' : 'Simpan'}
                                            </ButtonText>
                                        </Button>
                                    </div>
                                </div>
                            </Card>
                        );
                    })}
                </section>
            )}
        </PortalLayout>
    );
}
