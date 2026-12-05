import { Colors } from '@/constants/theme';
import type {
  ClaimStatus,
  DeliveryStatus,
  EdibilityStatus,
  FoodConditionStatus,
  HalalStatus,
  Order,
  OrderLifecycleStatus,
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

export function getHalalBadgeLabel(
  status: HalalStatus,
  certNumber?: string | null,
): string {
  switch (status) {
    case 'verified_mui':
      if (certNumber !== undefined && (!certNumber || certNumber.trim() === '')) {
        return 'Menunggu Sertifikat Halal';
      }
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
    case 'none':
      return {
        label: 'Ulasan Saja',
        backgroundColor: colors.backgroundContainer,
        textColor: colors.textSecondary,
      };
    case 'pending':
      return {
        label: 'Menunggu Mitra',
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
        label: 'Refund Ditolak',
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

export function resolveOrderLifecycleStatus(
  order: Pick<Order, 'lifecycle_status' | 'payment_status' | 'order_status' | 'fulfillment_type' | 'delivery_status'>,
): OrderLifecycleStatus {
  if (order.lifecycle_status) {
    return order.lifecycle_status;
  }
  if (order.order_status === 'refunded') {
    return 'direfund';
  }
  if (order.payment_status === 'failed' || order.payment_status === 'expired') {
    return 'kadaluarsa';
  }
  if (order.payment_status !== 'paid') {
    return 'belum_dibayar';
  }
  if (order.fulfillment_type === 'delivery') {
    switch (order.delivery_status) {
      case 'assigned':
        return 'diproses';
      case 'picking_up':
        return 'diambil';
      case 'on_the_way':
        return 'diantar';
      case 'delivered':
        return 'diterima';
      default:
        return 'mencari_driver';
    }
  }
  return order.order_status === 'picked_up' ? 'diterima' : 'diproses';
}

export function getOrderLifecycleMeta(
  status: OrderLifecycleStatus,
  colors: ThemePalette,
): { label: string; backgroundColor: string; textColor: string } {
  switch (status) {
    case 'belum_dibayar':
      return {
        label: 'Belum Dibayar',
        backgroundColor: colors.accentMuted,
        textColor: colors.accent,
      };
    case 'mencari_driver':
      return {
        label: 'Mencari Driver',
        backgroundColor: colors.accentMuted,
        textColor: colors.accent,
      };
    case 'diproses':
      return {
        label: 'Diproses',
        backgroundColor: colors.primaryMuted,
        textColor: colors.onPrimaryMuted,
      };
    case 'diambil':
      return {
        label: 'Diambil',
        backgroundColor: colors.primaryMuted,
        textColor: colors.onPrimaryMuted,
      };
    case 'diantar':
      return {
        label: 'Diantar',
        backgroundColor: colors.accentMuted,
        textColor: colors.accent,
      };
    case 'diterima':
      return {
        label: 'Diterima',
        backgroundColor: colors.secondaryMuted,
        textColor: colors.onSecondaryMuted,
      };
    case 'kadaluarsa':
      return {
        label: 'Kedaluwarsa',
        backgroundColor: colors.dangerMuted,
        textColor: colors.danger,
      };
    case 'direfund':
      return {
        label: 'Direfund',
        backgroundColor: colors.dangerMuted,
        textColor: colors.danger,
      };
  }
}

export function getDeliveryStatusMeta(
  status: DeliveryStatus | null | undefined,
  colors: ThemePalette,
): { label: string; backgroundColor: string; textColor: string } {
  switch (status) {
    case 'waiting_driver':
      return getOrderLifecycleMeta('mencari_driver', colors);
    case 'assigned':
      return getOrderLifecycleMeta('diproses', colors);
    case 'picking_up':
      return getOrderLifecycleMeta('diambil', colors);
    case 'on_the_way':
      return getOrderLifecycleMeta('diantar', colors);
    case 'delivered':
      return getOrderLifecycleMeta('diterima', colors);
    default:
      return getOrderLifecycleMeta('belum_dibayar', colors);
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

export function getTimeGreeting(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour >= 4 && hour < 11) {
    return 'Selamat pagi,';
  }
  if (hour >= 11 && hour < 15) {
    return 'Selamat siang,';
  }
  if (hour >= 15 && hour < 18) {
    return 'Selamat sore,';
  }
  return 'Selamat malam,';
}

export function getFirstName(name?: string | null, fallback = 'Food Hero'): string {
  const trimmed = name?.trim();
  if (!trimmed) {
    return fallback;
  }
  return trimmed.split(/\s+/)[0] || fallback;
}
