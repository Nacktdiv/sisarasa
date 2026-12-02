import type { ClaimStatus, HalalStatus, OrderStatus } from '@/types/portal';

export function formatRupiah(amount: number): string {
    return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
}

export function formatPickupWindow(start: string, end: string): string {
    return `${start.slice(0, 5)} - ${end.slice(0, 5)} WIB`;
}

export function getDiscountPercent(originalPrice: number, discountPrice: number): number {
    if (originalPrice <= 0) {
        return 0;
    }
    return Math.max(0, Math.round(((originalPrice - discountPrice) / originalPrice) * 100));
}

export function getHalalBadge(status: HalalStatus): {
    label: string;
    className: string;
} {
    switch (status) {
        case 'verified_mui':
            return {
                label: 'Verified Halal',
                className: 'bg-secondary-container text-on-secondary-container',
            };
        case 'self_declare':
            return {
                label: 'Muslim-Friendly',
                className: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
            };
        case 'non_halal':
            return {
                label: 'Non-Halal',
                className: 'bg-error-container text-on-error-container',
            };
    }
}

export function getOrderStatusBadge(status: OrderStatus): {
    label: string;
    className: string;
} {
    switch (status) {
        case 'picked_up':
            return {
                label: 'Sudah Diambil',
                className: 'bg-secondary-container text-on-secondary-container',
            };
        case 'paid':
            return {
                label: 'Siap Diambil',
                className: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
            };
        case 'refunded':
            return {
                label: 'Direfund',
                className: 'bg-error-container text-on-error-container',
            };
        case 'pending':
            return {
                label: 'Menunggu Bayar',
                className: 'bg-surface-container-high text-on-surface-variant',
            };
    }
}

export function getClaimStatusBadge(status: ClaimStatus): {
    label: string;
    className: string;
} {
    switch (status) {
        case 'approved':
            return {
                label: 'Disetujui',
                className: 'bg-secondary-container text-on-secondary-container',
            };
        case 'rejected':
            return {
                label: 'Ditolak',
                className: 'bg-error-container text-on-error-container',
            };
        case 'pending':
            return {
                label: 'Menunggu Mitra',
                className: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
            };
        case 'none':
            return {
                label: 'Ulasan Saja',
                className: 'bg-surface-container-high text-on-surface-variant',
            };
    }
}
