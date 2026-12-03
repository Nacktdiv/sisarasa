import { useForm } from '@inertiajs/react';
import {
    AlertCircle,
    FileText,
    Search,
    ShieldCheck,
    Store,
    X,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import {
    Badge,
    BadgeText,
    Box,
    Button,
    ButtonSpinner,
    ButtonText,
    Card,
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
    Select,
    Switch,
    Table,
    TableBody,
    TableData,
    TableHead,
    TableHeader,
    TableRow,
    Text,
    VStack,
} from '@/Components/ui';
import PortalLayout from '@/Layouts/PortalLayout';
import { getHalalBadge } from '@/lib/format';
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
            {/* Header */}
            <Card
                as="section"
                className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"
            >
                <VStack space="xs">
                    <Heading as="h1" size="2xl">
                        Verifikasi Kemitraan &amp; Status Halal
                    </Heading>
                    <Text size="sm" muted>
                        Kelola status aktif outlet UMKM dan verifikasi nomor sertifikat halal MUI/BPJPH.
                    </Text>
                </VStack>

                <HStack space="md" className="flex-wrap">
                    <Box className="rounded-xl border border-outline-variant bg-surface-container-low px-4 py-2.5">
                        <Text size="xs" className="font-medium text-muted">
                            Outlet Aktif
                        </Text>
                        <Heading size="lg">
                            {activeCount} / {merchants.length}
                        </Heading>
                    </Box>
                    <Box className="rounded-xl border border-outline-variant bg-surface-container-low px-4 py-2.5">
                        <Text size="xs" className="font-medium text-muted">
                            Verified Halal
                        </Text>
                        <Heading size="lg" className="text-secondary">
                            {verifiedCount}
                        </Heading>
                    </Box>
                </HStack>
            </Card>

            {registeredAccounts && (
                <Card as="section" className="p-5">
                    <VStack space="md">
                        <HStack className="flex-wrap justify-between gap-3">
                            <VStack>
                                <Heading as="h2" size="md">
                                    Pantauan Pendaftaran Akun Platform
                                </Heading>
                                <Text size="xs" muted>
                                    Ringkasan registrasi Pembeli, Driver, dan Mitra UMKM terdaftar.
                                </Text>
                            </VStack>
                            <HStack space="sm" className="flex-wrap">
                                <Badge variant="muted">
                                    <BadgeText>Pembeli: {registeredAccounts.buyers_count}</BadgeText>
                                </Badge>
                                <Badge variant="muted">
                                    <BadgeText>Driver: {registeredAccounts.drivers_count}</BadgeText>
                                </Badge>
                                <Badge variant="success">
                                    <BadgeText>Mitra: {registeredAccounts.merchants_count}</BadgeText>
                                </Badge>
                            </HStack>
                        </HStack>

                        {registeredAccounts.accounts.length > 0 && (
                            <Box className="overflow-x-auto">
                                <Table className="text-xs">
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Nama</TableHead>
                                            <TableHead>Peran</TableHead>
                                            <TableHead>Email / Telepon</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {registeredAccounts.accounts.slice(0, 8).map((account) => (
                                            <TableRow key={account.id}>
                                                <TableData className="text-xs font-semibold">
                                                    {account.name}
                                                </TableData>
                                                <TableData className="text-xs">
                                                    <Badge variant="muted">
                                                        <BadgeText>{account.role}</BadgeText>
                                                    </Badge>
                                                </TableData>
                                                <TableData className="text-xs text-on-surface-variant">
                                                    {account.email ?? account.phone ?? '-'}
                                                </TableData>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </Box>
                        )}
                    </VStack>
                </Card>
            )}

            {/* Filter Controls */}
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
                        aria-label="Cari outlet, pemilik, atau alamat"
                        placeholder="Cari outlet, pemilik, atau alamat..."
                    />
                </Input>

                <HStack space="sm" className="flex-wrap" role="group" aria-label="Filter status halal">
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
                            <Button
                                key={item.id}
                                type="button"
                                size="sm"
                                variant={active ? 'default' : 'outline'}
                                onClick={() => setHalalFilter(item.id)}
                                className="min-h-[40px]"
                            >
                                <ButtonText>{item.label}</ButtonText>
                            </Button>
                        );
                    })}
                </HStack>
            </Card>

            {/* Merchants Table */}
            {merchants.length === 0 ? (
                <Card as="section" className="border-dashed p-8 text-center">
                    <Store className="mx-auto h-8 w-8 text-muted" aria-hidden="true" />
                    <Heading as="h2" size="md" className="mt-3">
                        Belum ada mitra UMKM terdaftar
                    </Heading>
                    <Text size="sm" muted className="mt-1">
                        Mitra yang mendaftar akan tampil di tabel ini untuk diverifikasi.
                    </Text>
                </Card>
            ) : filteredMerchants.length === 0 ? (
                <Card as="section" className="border-dashed p-8 text-center">
                    <Heading as="h2" size="md">
                        Tidak ada mitra yang sesuai filter
                    </Heading>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                            setSearchQuery('');
                            setHalalFilter('all');
                        }}
                        className="mt-3"
                    >
                        <ButtonText>Reset Filter</ButtonText>
                    </Button>
                </Card>
            ) : (
                <Card as="section" size="none" className="overflow-hidden">
                    <Box className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="px-5 py-3.5">Outlet &amp; Alamat</TableHead>
                                    <TableHead className="px-4 py-3.5">Status Halal &amp; Sertifikat</TableHead>
                                    <TableHead className="px-4 py-3.5">Total Paket</TableHead>
                                    <TableHead className="px-4 py-3.5">Status Outlet</TableHead>
                                    <TableHead className="px-5 py-3.5 text-right">Aksi</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredMerchants.map((merchant) => {
                                    const badge = getHalalBadge(merchant.halal_status);
                                    return (
                                        <TableRow key={merchant.id}>
                                            <TableData className="px-5 py-4">
                                                <Text size="sm" bold>
                                                    {merchant.store_name}
                                                </Text>
                                                <Text size="xs" muted>
                                                    {merchant.address ?? 'Alamat belum diisi'}
                                                </Text>
                                                <Text size="xs" className="mt-0.5 text-muted">
                                                    Pemilik: {merchant.owner_name} ({merchant.surprise_boxes_count}{' '}
                                                    paket)
                                                </Text>
                                            </TableData>
                                            <TableData className="px-4 py-4">
                                                <span
                                                    className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
                                                >
                                                    {badge.label}
                                                </span>
                                                <Text size="xs" muted className="mt-1 font-mono">
                                                    {merchant.halal_cert_number || 'Tanpa nomor sertifikat'}
                                                </Text>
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
                                            </TableData>
                                            <TableData className="px-4 py-4 text-xs font-semibold">
                                                {merchant.surprise_boxes_count} Paket
                                            </TableData>
                                            <TableData className="px-4 py-4">
                                                <Badge variant={merchant.is_active ? 'success' : 'muted'}>
                                                    <BadgeText>
                                                        {merchant.is_active ? 'Aktif' : 'Nonaktif'}
                                                    </BadgeText>
                                                </Badge>
                                            </TableData>
                                            <TableData className="px-5 py-4 text-right">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => openEditModal(merchant)}
                                                    className="rounded-xl"
                                                >
                                                    <ShieldCheck
                                                        className="h-4 w-4 text-primary"
                                                        aria-hidden="true"
                                                    />
                                                    <ButtonText>Perbarui</ButtonText>
                                                </Button>
                                            </TableData>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    </Box>
                </Card>
            )}

            {/* Edit Halal & Active Modal */}
            <Modal
                isOpen={Boolean(editingMerchant)}
                onClose={() => setEditingMerchant(null)}
                size="sm"
            >
                <ModalBackdrop />
                <ModalContent aria-labelledby="edit-merchant-title">
                    <ModalHeader>
                        <VStack>
                            <Heading as="h2" id="edit-merchant-title" size="md">
                                Verifikasi Mitra UMKM
                            </Heading>
                            <Text size="xs" muted>
                                {editingMerchant?.store_name}
                            </Text>
                        </VStack>
                        <ModalCloseButton aria-label="Tutup dialog verifikasi">
                            <X className="h-5 w-5" aria-hidden="true" />
                        </ModalCloseButton>
                    </ModalHeader>

                    <form onSubmit={handleSubmitUpdate}>
                        <ModalBody>
                            <VStack space="lg">
                                <FormControl>
                                    <FormControlLabel htmlFor="halal-status-select">
                                        <FormControlLabelText>Status Sertifikasi Halal</FormControlLabelText>
                                    </FormControlLabel>
                                    <Select
                                        id="halal-status-select"
                                        value={editForm.data.halal_status}
                                        onChange={(event) =>
                                            editForm.setData(
                                                'halal_status',
                                                event.target.value as HalalStatus,
                                            )
                                        }
                                    >
                                        <option value="verified_mui">Verified Halal (MUI/BPJPH)</option>
                                        <option value="self_declare">Muslim-Friendly (Self-Declare)</option>
                                        <option value="non_halal">Non-Halal</option>
                                    </Select>
                                </FormControl>

                                <FormControl isInvalid={Boolean(editForm.errors.halal_cert_number)}>
                                    <FormControlLabel htmlFor="halal-cert-input">
                                        <FormControlLabelText>
                                            Nomor Sertifikat Halal MUI/BPJPH
                                        </FormControlLabelText>
                                    </FormControlLabel>
                                    <InputField
                                        id="halal-cert-input"
                                        type="text"
                                        value={editForm.data.halal_cert_number}
                                        onChange={(event) =>
                                            editForm.setData('halal_cert_number', event.target.value)
                                        }
                                        placeholder="Contoh: ID35110000123450126"
                                        className="font-mono placeholder:font-sans"
                                    />
                                    {editForm.errors.halal_cert_number && (
                                        <FormControlError>
                                            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                                            <FormControlErrorText>
                                                {editForm.errors.halal_cert_number}
                                            </FormControlErrorText>
                                        </FormControlError>
                                    )}
                                </FormControl>

                                <FormControl isInvalid={Boolean(editForm.errors.halal_cert_document)}>
                                    <FormControlLabel htmlFor="halal-cert-doc">
                                        <FormControlLabelText>
                                            Dokumen Sertifikat (PDF/JPG/PNG, opsional)
                                        </FormControlLabelText>
                                    </FormControlLabel>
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
                                        className="block w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-xs text-on-surface file:mr-3 file:rounded-lg file:border-0 file:bg-primary-container file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-on-primary"
                                    />
                                    {editForm.errors.halal_cert_document && (
                                        <FormControlError>
                                            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                                            <FormControlErrorText>
                                                {editForm.errors.halal_cert_document}
                                            </FormControlErrorText>
                                        </FormControlError>
                                    )}
                                </FormControl>

                                <HStack
                                    space="md"
                                    className="justify-between rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2.5"
                                >
                                    <Text size="sm" bold>
                                        Izinkan outlet tampil &amp; berjualan
                                    </Text>
                                    <Switch
                                        value={editForm.data.is_active}
                                        onValueChange={(checked) =>
                                            editForm.setData('is_active', checked)
                                        }
                                        aria-label="Izinkan outlet tampil dan berjualan"
                                    />
                                </HStack>
                            </VStack>
                        </ModalBody>

                        <ModalFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setEditingMerchant(null)}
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
                                    {editForm.processing ? 'Menyimpan...' : 'Simpan Verifikasi'}
                                </ButtonText>
                            </Button>
                        </ModalFooter>
                    </form>
                </ModalContent>
            </Modal>
        </PortalLayout>
    );
}
