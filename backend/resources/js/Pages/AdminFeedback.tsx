import { router } from '@inertiajs/react';
import { MessageSquare, Send } from 'lucide-react';
import { useMemo, useState } from 'react';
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
    FormControlLabel,
    FormControlLabelText,
    Heading,
    HStack,
    InputField,
    Select,
    Text,
    VStack,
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
                <VStack space="lg">
                    <Box className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                        <VStack space="xs">
                            <Heading as="h1" size="2xl">
                                Feedback &amp; Laporan Lintas Peran
                            </Heading>
                            <Text size="sm" muted>
                                Kelola masukan dan laporan dari pembeli, driver, dan mitra UMKM.
                            </Text>
                        </VStack>
                        <Badge variant="muted" className="self-start px-3.5 py-1.5 font-bold sm:self-auto">
                            <BadgeText>
                                {reports.filter((r) => r.status === 'open').length} Laporan Baru
                            </BadgeText>
                        </Badge>
                    </Box>

                    <Box className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <HStack space="sm" className="flex-wrap">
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
                        </HStack>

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
                    </Box>
                </VStack>
            </Card>

            {filteredReports.length === 0 ? (
                <Card as="section" className="border-dashed p-8 text-center">
                    <MessageSquare className="mx-auto h-8 w-8 text-muted" aria-hidden="true" />
                    <Text size="md" bold className="mt-3">
                        Belum ada feedback atau laporan yang sesuai filter
                    </Text>
                    <Text size="sm" muted className="mt-1">
                        Masukan dari aplikasi Pembeli, Driver, dan Portal Mitra akan tampil di sini.
                    </Text>
                </Card>
            ) : (
                <VStack space="lg">
                    {filteredReports.map((report) => {
                        const statusMeta = STATUS_BADGE[report.status];
                        const currentStatus = draftStatus[report.id] ?? report.status;
                        const currentNote = draftNote[report.id] ?? report.admin_note ?? '';
                        const isSaving = savingId === report.id;

                        return (
                            <Card as="article" key={report.id} className="p-5">
                                <VStack space="md">
                                    <VStack space="xs">
                                        <HStack space="sm" className="flex-wrap">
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
                                                <Text as="span" size="xs" bold className="font-mono text-primary">
                                                    Order {report.order_qr_token}
                                                </Text>
                                            )}
                                        </HStack>

                                        <Heading as="h2" size="md">
                                            {report.subject}
                                        </Heading>
                                        <Text size="xs" muted>
                                            Oleh {report.reporter_name ?? 'Pengguna'}
                                            {report.reporter_email ? ` (${report.reporter_email})` : ''}
                                            {report.reporter_phone ? ` · ${report.reporter_phone}` : ''}
                                        </Text>
                                    </VStack>

                                    <Divider />

                                    <Text size="sm" className="leading-relaxed">
                                        {report.message}
                                    </Text>

                                    <Box className="grid gap-3 pt-1 sm:grid-cols-12 sm:items-end">
                                        <FormControl className="sm:col-span-3">
                                            <FormControlLabel htmlFor={`status-${report.id}`}>
                                                <FormControlLabelText>Status</FormControlLabelText>
                                            </FormControlLabel>
                                            <Select
                                                id={`status-${report.id}`}
                                                value={currentStatus}
                                                onChange={(e) =>
                                                    setDraftStatus((prev) => ({
                                                        ...prev,
                                                        [report.id]: e.target.value as FeedbackStatus,
                                                    }))
                                                }
                                            >
                                                <option value="open">Terbuka</option>
                                                <option value="in_review">Ditinjau Admin</option>
                                                <option value="resolved">Selesai</option>
                                                <option value="dismissed">Ditutup</option>
                                            </Select>
                                        </FormControl>

                                        <FormControl className="sm:col-span-7">
                                            <FormControlLabel htmlFor={`note-${report.id}`}>
                                                <FormControlLabelText>
                                                    Tanggapan Admin
                                                </FormControlLabelText>
                                            </FormControlLabel>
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
                                            />
                                        </FormControl>

                                        <Box className="sm:col-span-2">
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
                                        </Box>
                                    </Box>
                                </VStack>
                            </Card>
                        );
                    })}
                </VStack>
            )}
        </PortalLayout>
    );
}
