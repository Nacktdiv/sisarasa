import * as Linking from 'expo-linking';

export interface SisarasaDeepLinkTarget {
  href: string;
  replace: boolean;
  isPaymentCallback: boolean;
}

/**
 * Normalizes incoming sisarasa:// URLs (including Midtrans Snap return callbacks)
 * into Expo Router destinations.
 */
export function parseSisarasaDeepLink(rawUrl: string): SisarasaDeepLinkTarget | null {
  if (!rawUrl || !rawUrl.toLowerCase().startsWith('sisarasa:')) {
    return null;
  }

  const parsed = Linking.parse(rawUrl);
  const routeSegment = [parsed.hostname, parsed.path]
    .filter((part): part is string => typeof part === 'string' && part.trim() !== '')
    .join('/')
    .replace(/^\/+|\/+$/g, '');

  const normalized = routeSegment.toLowerCase();

  if (
    normalized === 'payment/callback' ||
    normalized === 'checkout/callback' ||
    normalized === 'midtrans/callback' ||
    normalized === 'midtrans' ||
    normalized === 'payment'
  ) {
    return {
      href: '/(tabs)/orders',
      replace: true,
      isPaymentCallback: true,
    };
  }

  if (normalized === 'orders') {
    return {
      href: '/(tabs)/orders',
      replace: true,
      isPaymentCallback: false,
    };
  }

  if (normalized === 'impact' || normalized === 'profile') {
    return {
      href: '/(tabs)/profile',
      replace: true,
      isPaymentCallback: false,
    };
  }

  const orderDetailMatch = /^orders\/(\d+)$/i.exec(routeSegment);
  if (orderDetailMatch) {
    return {
      href: `/orders/${orderDetailMatch[1]}`,
      replace: false,
      isPaymentCallback: false,
    };
  }

  const claimMatch = /^orders\/(\d+)\/claim$/i.exec(routeSegment);
  if (claimMatch) {
    return {
      href: `/orders/${claimMatch[1]}/claim`,
      replace: false,
      isPaymentCallback: false,
    };
  }

  const merchantMatch = /^merchants\/(\d+)$/i.exec(routeSegment);
  if (merchantMatch) {
    return {
      href: `/merchants/${merchantMatch[1]}`,
      replace: false,
      isPaymentCallback: false,
    };
  }

  return null;
}
