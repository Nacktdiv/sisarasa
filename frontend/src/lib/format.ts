import { Colors } from '@/constants/theme';
import type { HalalStatus } from '@/types/sisarasa';

type ThemePalette = (typeof Colors)['light'] | (typeof Colors)['dark'];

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
