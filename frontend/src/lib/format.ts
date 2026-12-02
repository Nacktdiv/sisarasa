import { Colors } from '@/constants/theme';
import type {
  ClaimStatus,
  DeliveryStatus,
  EdibilityStatus,
  FoodConditionStatus,
  HalalStatus,
  OrderStatus,
} from '@/types/sisarasa';

type ThemePalette = (typeof Colors)['light'] | (typeof Colors)['dark'];

export function formatRupiah(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
}

export function formatPickupWindow(start: string, end: string): string {
  return `${start.slice(0, 5)} - ${end.slice(0, 5)} WIB`;
}

export function formatDateTimeId(iso: string | null): string {
  if (!iso) {
    return '-';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getDiscountPercent(originalPrice: number, discountPrice: number): number {
  if (originalPrice <= 0) {
    return 0;
  }
  return Math.max(0, Math.round(((originalPrice - discountPrice) / originalPrice) * 100));
}

export function getHalalBadgeLabel(status: HalalStatus): string {
  switch (status) {
    case 'verified_mui':
      return 'Verified Halal';
    case 'self_declare':
      return 'Muslim-Friendly';
    case 'non_halal':
      return 'Non-Halal';
  }
}

export function getHalalBadgeColors(
  status: HalalStatus,
  colors: ThemePalette,
): { backgroundColor: string; textColor: string } {
  switch (status) {
    case 'verified_mui':
      return {
        backgroundColor: colors.secondaryMuted,
        textColor: colors.onSecondaryMuted,
      };
    case 'self_declare':
      return {
        backgroundColor: colors.accentMuted,
        textColor: colors.accent,
      };
    case 'non_halal':
      return {
        backgroundColor: colors.dangerMuted,
        textColor: colors.danger,
      };
  }
}

export function getOrderStatusMeta(
  status: OrderStatus,
  colors: ThemePalette,
): { label: string; backgroundColor: string; textColor: string } {
  switch (status) {
    case 'paid':
      return {
        label: 'Siap Diambil',
        backgroundColor: colors.secondaryMuted,
        textColor: colors.onSecondaryMuted,
      };
    case 'picked_up':
      return {
        label: 'Sudah Diambil',
        backgroundColor: colors.primaryMuted,
        textColor: colors.onPrimaryMuted,
      };
    case 'pending':
      return {
        label: 'Menunggu Bayar',
        backgroundColor: colors.accentMuted,
        textColor: colors.accent,
      };
    case 'refunded':
      return {
        label: 'Direfund',
        backgroundColor: colors.dangerMuted,
        textColor: colors.danger,
      };
  }
}

export function getClaimStatusMeta(
  status: ClaimStatus,
  colors: ThemePalette,
): { label: string; backgroundColor: string; textColor: string } {
  switch (status) {
    case 'pending':
      return {
        label: 'Menunggu Review',
        backgroundColor: colors.accentMuted,
        textColor: colors.accent,
      };
    case 'approved':
      return {
        label: 'Refund Disetujui',
        backgroundColor: colors.secondaryMuted,
        textColor: colors.onSecondaryMuted,
      };
    case 'rejected':
      return {
        label: 'Klaim Ditolak',
        backgroundColor: colors.dangerMuted,
        textColor: colors.danger,
      };
  }
}

export function getEdibilityMeta(
  status: EdibilityStatus | undefined,
  qualityScore: number | null | undefined,
  colors: ThemePalette,
): { label: string; shortLabel: string; backgroundColor: string; textColor: string; isInedible: boolean } {
  const isInedible = status === 'inedible_compost_feed';
  const scoreSuffix = typeof qualityScore === 'number' ? ` · ${qualityScore}%` : '';

  if (isInedible) {
    return {
      label: `Pakan Ternak / Kompos${scoreSuffix}`,
      shortLabel: `Kompos / Pakan${scoreSuffix}`,
      backgroundColor: colors.accentMuted,
      textColor: colors.accent,
      isInedible: true,
    };
  }

  return {
    label: `Layak Makan${scoreSuffix}`,
    shortLabel: `Layak Makan${scoreSuffix}`,
    backgroundColor: colors.secondaryMuted,
    textColor: colors.onSecondaryMuted,
    isInedible: false,
  };
}

export function getDeliveryStatusMeta(
  status: DeliveryStatus | null | undefined,
  colors: ThemePalette,
): { label: string; backgroundColor: string; textColor: string } {
  switch (status) {
    case 'waiting_driver':
      return {
        label: 'Mencari Kurir',
        backgroundColor: colors.accentMuted,
        textColor: colors.accent,
      };
    case 'assigned':
      return {
        label: 'Kurir Menuju Outlet',
        backgroundColor: colors.primaryMuted,
        textColor: colors.onPrimaryMuted,
      };
    case 'picking_up':
      return {
        label: 'Diambil di Outlet',
        backgroundColor: colors.primaryMuted,
        textColor: colors.onPrimaryMuted,
      };
    case 'on_the_way':
      return {
        label: 'Sedang Diantar',
        backgroundColor: colors.accentMuted,
        textColor: colors.accent,
      };
    case 'delivered':
      return {
        label: 'Sudah Tiba',
        backgroundColor: colors.secondaryMuted,
        textColor: colors.onSecondaryMuted,
      };
    default:
      return {
        label: 'Menunggu Pembayaran',
        backgroundColor: colors.backgroundContainer,
        textColor: colors.textSecondary,
      };
  }
}

export function getFoodConditionMeta(
  status: FoodConditionStatus | null | undefined,
  colors: ThemePalette,
): { label: string; backgroundColor: string; textColor: string } {
  switch (status) {
    case 'fragile':
      return {
        label: 'Dijaga Hati-Hati',
        backgroundColor: colors.accentMuted,
        textColor: colors.accent,
      };
    case 'leaking_risk':
      return {
        label: 'Perhatian Kemasan',
        backgroundColor: colors.dangerMuted,
        textColor: colors.danger,
      };
    default:
      return {
        label: 'Kemasan Utuh & Aman',
        backgroundColor: colors.secondaryMuted,
        textColor: colors.onSecondaryMuted,
      };
  }
}
