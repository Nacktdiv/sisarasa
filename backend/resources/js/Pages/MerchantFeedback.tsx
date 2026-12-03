import { useForm } from '@inertiajs/react';
import { AlertCircle, MessageSquare, Send } from 'lucide-react';
import { type FormEvent } from 'react';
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
    InputField,
    Select,
    Text,
    Textarea,
    VStack,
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
                <VStack space="lg">
                    <VStack space="xs">
                        <Heading as="h1" size="2xl">
                            Kirim Feedback atau Laporan ke Admin
                        </Heading>
                        <Text size="sm" muted>
                            Laporkan kendala teknis, operasional kurir, atau masukan layanan.
                        </Text>
                    </VStack>

                    <form onSubmit={handleSubmit}>
                        <VStack space="lg">
                            <Box className="grid gap-4 sm:grid-cols-2">
                                <FormControl>
                                    <FormControlLabel htmlFor="mitra-category">
                                        <FormControlLabelText>Kategori Laporan</FormControlLabelText>
                                    </FormControlLabel>
                                    <Select
                                        id="mitra-category"
                                        value={form.data.category}
                                        onChange={(e) =>
                                            form.setData('category', e.target.value as FeedbackCategory)
                                        }
                                    >
                                        <option value="bug">Bug / Error Aplikasi</option>
                                        <option value="complaint">Keluhan Operasional / Kurir</option>
                                        <option value="fraud_report">Laporan Indikasi Kecurangan</option>
                                        <option value="suggestion">Saran Peningkatan Layanan</option>
                                        <option value="other">Lainnya</option>
                                    </Select>
                                </FormControl>

                                <FormControl isRequired isInvalid={Boolean(form.errors.subject)}>
                                    <FormControlLabel htmlFor="mitra-subject">
                                        <FormControlLabelText>Judul Singkat</FormControlLabelText>
                                    </FormControlLabel>
                                    <InputField
                                        id="mitra-subject"
                                        type="text"
                                        value={form.data.subject}
                                        onChange={(e) => form.setData('subject', e.target.value)}
                                        placeholder="Misal: Kendala pickup driver atau verifikasi akun"
                                        maxLength={140}
                                    />
                                    {form.errors.subject && (
                                        <FormControlError>
                                            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                            <FormControlErrorText>{form.errors.subject}</FormControlErrorText>
                                        </FormControlError>
                                    )}
                                </FormControl>
                            </Box>

                            <FormControl isRequired isInvalid={Boolean(form.errors.message)}>
                                <FormControlLabel htmlFor="mitra-message">
                                    <FormControlLabelText>Detail Pesan</FormControlLabelText>
                                </FormControlLabel>
                                <Textarea
                                    id="mitra-message"
                                    rows={4}
                                    value={form.data.message}
                                    onChange={(e) => form.setData('message', e.target.value)}
                                    maxLength={2000}
                                    placeholder="Jelaskan kronologi kendala atau saran Anda secara lengkap..."
                                />
                                {form.errors.message && (
                                    <FormControlError>
                                        <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                        <FormControlErrorText>{form.errors.message}</FormControlErrorText>
                                    </FormControlError>
                                )}
                            </FormControl>

                            <Box>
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
                            </Box>
                        </VStack>
                    </form>
                </VStack>
            </Card>

            <Card as="section">
                <VStack space="lg">
                    <Heading as="h2" size="md">
                        Riwayat Laporan Outlet ({reports.length})
                    </Heading>

                    {reports.length === 0 ? (
                        <Box className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low p-6 text-center">
                            <MessageSquare className="mx-auto h-7 w-7 text-muted" aria-hidden="true" />
                            <Text size="sm" bold className="mt-2">
                                Belum ada laporan yang dikirim
                            </Text>
                        </Box>
                    ) : (
                        <VStack space="md">
                            {reports.map((report, index) => {
                                const badge = STATUS_BADGE[report.status];
                                return (
                                    <VStack key={report.id} space="xs">
                                        {index > 0 && <Divider className="mb-1" />}
                                        <HStack className="flex-wrap justify-between gap-2">
                                            <Text size="sm" bold>
                                                {report.subject}
                                            </Text>
                                            <Badge variant={badge.variant}>
                                                <BadgeText>{badge.label}</BadgeText>
                                            </Badge>
                                        </HStack>
                                        <Text size="xs" muted>
                                            {report.message}
                                        </Text>
                                        {report.admin_note && (
                                            <Text size="xs" bold className="text-primary pt-1">
                                                Tanggapan Admin: {report.admin_note}
                                            </Text>
                                        )}
                                    </VStack>
                                );
                            })}
                        </VStack>
                    )}
                </VStack>
            </Card>
        </PortalLayout>
    );
}
