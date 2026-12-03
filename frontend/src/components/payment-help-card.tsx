import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Platform, useColorScheme } from 'react-native';

import { Alert, AlertText } from '@/components/ui/alert';
import { Button, ButtonSpinner, ButtonText } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { HStack } from '@/components/ui/hstack';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { Colors } from '@/constants/theme';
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
    <Card size="sm" className="w-full bg-muted p-3.5">
      <VStack space="sm">
        <HStack space="xs" className="items-center">
          <Ionicons name="card-outline" size={18} color={colors.primary} />
          <Text size="sm" bold className="text-foreground">
            Bantuan Pembayaran (Belum Dibayar)
          </Text>
        </HStack>

        <Text size="xs" className="text-muted-foreground leading-4">
          {lockedUntil
            ? `Selesaikan sebelum ${formatDateTimeId(lockedUntil)}. Muat ulang link jika Snap gagal.`
            : 'Selesaikan pembayaran agar pesanan segera diproses.'}
        </Text>

        {infoMessage && (
          <Alert variant="success" className="py-2 px-3">
            <AlertText className="text-xs">{infoMessage}</AlertText>
          </Alert>
        )}
        {errorMessage && (
          <Alert variant="destructive" className="py-2 px-3">
            <AlertText className="text-xs">{errorMessage}</AlertText>
          </Alert>
        )}

        <Button
          disabled={busyAction !== null}
          onPress={() => void runAction('retry_snap')}
          variant="default"
          size="default">
          {busyAction === 'retry_snap' ? (
            <ButtonSpinner color={colors.onPrimary} />
          ) : (
            <Ionicons name="refresh-circle-outline" size={18} color={colors.onPrimary} />
          )}
          <ButtonText size="sm">
            {busyAction === 'retry_snap'
              ? 'Menyiapkan Link Baru...'
              : 'Bayar Sekarang / Link Baru'}
          </ButtonText>
        </Button>

        <HStack space="sm">
          <Button
            disabled={busyAction !== null}
            onPress={() => void runAction('sync_status')}
            variant="outline"
            size="default"
            className="flex-1 px-3">
            {busyAction === 'sync_status' ? (
              <ButtonSpinner color={colors.primary} />
            ) : (
              <Ionicons name="sync-outline" size={15} color={colors.primary} />
            )}
            <ButtonText size="sm" className="text-primary dark:text-primary-strong">
              {busyAction === 'sync_status' ? 'Mengecek...' : 'Cek Status'}
            </ButtonText>
          </Button>

          {sandboxEnabled && (
            <Button
              disabled={busyAction !== null}
              onPress={() => void runAction('sandbox_confirm')}
              variant="secondary"
              size="default"
              className="flex-1 px-3">
              {busyAction === 'sandbox_confirm' ? (
                <ButtonSpinner color={colors.onPrimary} />
              ) : (
                <Ionicons name="checkmark-done-outline" size={15} color={colors.onPrimary} />
              )}
              <ButtonText size="sm">
                {busyAction === 'sandbox_confirm' ? 'Memproses...' : 'Lunas (Sandbox)'}
              </ButtonText>
            </Button>
          )}
        </HStack>
      </VStack>
    </Card>
  );
}
