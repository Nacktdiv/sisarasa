import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';

import { Colors, Radius, Spacing } from '@/constants/theme';
import { formatDateTimeId } from '@/lib/format';
import { assistOrderPayment, extractApiErrorMessage } from '@/services/api';
import type { Order, PaymentHelpAction } from '@/types/sisarasa';

export async function openSnapCheckoutUrl(redirectUrl: string | null | undefined): Promise<void> {
  if (!redirectUrl) {
    return;
  }
  try {
    if (Platform.OS === 'web') {
      await WebBrowser.openBrowserAsync(redirectUrl);
    } else {
      const returnUrl = Linking.createURL('payment/callback');
      await WebBrowser.openAuthSessionAsync(redirectUrl, returnUrl);
    }
  } catch {
    // Callers handle unpaid state cleanly if browser closes or fails.
  }
}

interface PaymentHelpCardProps {
  orderId: number;
  lockedUntil?: string | null;
  sandboxEnabled?: boolean;
  onUpdated: (order: Order) => Promise<void> | void;
}

/**
 * Shared payment assistance card for unpaid orders: checks Midtrans settlement,
 * generates a fresh retry order_id if Snap errored, or confirms sandbox dev payment.
 */
export function PaymentHelpCard({
  orderId,
  lockedUntil = null,
  sandboxEnabled = false,
  onUpdated,
}: PaymentHelpCardProps) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const [busyAction, setBusyAction] = useState<PaymentHelpAction | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const runAction = async (action: PaymentHelpAction) => {
    if (busyAction !== null) {
      return;
    }
    setBusyAction(action);
    setInfoMessage(null);
    setErrorMessage(null);

    try {
      const result = await assistOrderPayment(orderId, action);
      const mode = result.payment?.mode;

      if (mode === 'snap' && result.payment.redirect_url) {
        await openSnapCheckoutUrl(result.payment.redirect_url);
        const synced = await assistOrderPayment(orderId, 'sync_status');
        await onUpdated(synced.order);
        if (synced.order.payment_status !== 'paid') {
          setInfoMessage('Halaman pembayaran dibuka ulang. Jika sudah membayar, tekan Cek Status.');
        }
        return;
      }

      await onUpdated(result.order);
      if (result.order.payment_status === 'paid') {
        setInfoMessage('Pembayaran terkonfirmasi lunas.');
      } else {
        setInfoMessage('Status pembayaran masih Belum Dibayar di Midtrans.');
      }
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Gagal memproses bantuan pembayaran.'));
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <View
      style={[
        styles.box,
        { backgroundColor: colors.backgroundContainer, borderColor: colors.border },
      ]}>
      <View style={styles.headerRow}>
        <Ionicons name="card-outline" size={18} color={colors.primary} />
        <Text style={[styles.title, { color: colors.text }]}>
          Bantuan Pembayaran (Belum Dibayar)
        </Text>
      </View>

      <Text style={[styles.desc, { color: colors.textSecondary }]}>
        {lockedUntil
          ? `Selesaikan sebelum ${formatDateTimeId(lockedUntil)}. Jika Snap macet atau hanya bisa sekali bayar, muat ulang link pembayaran baru.`
          : 'Selesaikan pembayaran agar pesanan diproses outlet / masuk antrean kurir.'}
      </Text>

      {infoMessage && (
        <Text style={[styles.feedback, { color: colors.secondary }]}>{infoMessage}</Text>
      )}
      {errorMessage && (
        <Text style={[styles.feedback, { color: colors.danger }]}>{errorMessage}</Text>
      )}

      <Pressable
        accessibilityRole="button"
        disabled={busyAction !== null}
        onPress={() => void runAction('retry_snap')}
        style={[
          styles.primaryBtn,
          {
            backgroundColor: colors.primaryContainer,
            opacity: busyAction !== null ? 0.65 : 1,
          },
        ]}>
        <Ionicons name="refresh-circle-outline" size={18} color={colors.onPrimary} />
        <Text style={[styles.primaryBtnText, { color: colors.onPrimary }]}>
          {busyAction === 'retry_snap'
            ? 'Menyiapkan Link Baru...'
            : 'Bayar Sekarang / Buat Link Baru'}
        </Text>
      </Pressable>

      <View style={styles.secondaryRow}>
        <Pressable
          accessibilityRole="button"
          disabled={busyAction !== null}
          onPress={() => void runAction('sync_status')}
          style={[
            styles.secondaryBtn,
            {
              backgroundColor: colors.backgroundElement,
              borderColor: colors.border,
              opacity: busyAction !== null ? 0.65 : 1,
            },
          ]}>
          <Ionicons name="sync-outline" size={15} color={colors.primary} />
          <Text style={[styles.secondaryBtnText, { color: colors.primary }]}>
            {busyAction === 'sync_status' ? 'Mengecek...' : 'Cek Status Bayar'}
          </Text>
        </Pressable>

        {sandboxEnabled && (
          <Pressable
            accessibilityRole="button"
            disabled={busyAction !== null}
            onPress={() => void runAction('sandbox_confirm')}
            style={[
              styles.secondaryBtn,
              {
                backgroundColor: colors.secondaryMuted,
                borderColor: colors.border,
                opacity: busyAction !== null ? 0.65 : 1,
              },
            ]}>
            <Ionicons name="checkmark-done-outline" size={15} color={colors.onSecondaryMuted} />
            <Text style={[styles.secondaryBtnText, { color: colors.onSecondaryMuted }]}>
              {busyAction === 'sandbox_confirm' ? 'Memproses...' : 'Lunas (Sandbox)'}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    width: '100%',
    padding: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
  },
  desc: {
    fontSize: 12,
    lineHeight: 17,
  },
  feedback: {
    fontSize: 12,
    fontWeight: '600',
  },
  primaryBtn: {
    minHeight: 44,
    borderRadius: Radius.pill,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  primaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radius.pill,
    borderWidth: 1,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  secondaryBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
