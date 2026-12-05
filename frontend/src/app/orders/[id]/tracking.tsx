import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';

import { LeafletMap } from '@/components/leaflet-map';
import { OfflineBanner } from '@/components/offline-banner';
import { PaymentHelpCard } from '@/components/payment-help-card';
import { Badge, BadgeText } from '@/components/ui/badge';
import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Divider } from '@/components/ui/divider';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { Pressable } from '@/components/ui/pressable';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Spinner } from '@/components/ui/spinner';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { Colors } from '@/constants/theme';
import {
  formatRupiah,
  getFoodConditionMeta,
  getOrderLifecycleMeta,
} from '@/lib/format';
import { extractApiErrorMessage, fetchOrderTracking } from '@/services/api';
import type { OrderLifecycleStatus, OrderTrackingData } from '@/types/sisarasa';

const STEPS: { key: OrderLifecycleStatus; label: string }[] = [
  { key: 'belum_dibayar', label: 'Belum Dibayar' },
  { key: 'mencari_driver', label: 'Mencari Driver' },
  { key: 'diproses', label: 'Diproses' },
  { key: 'diambil', label: 'Diambil' },
  { key: 'diantar', label: 'Diantar' },
  { key: 'diterima', label: 'Diterima' },
];

export default function OrderTrackingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const orderId = Number(id);

  const [tracking, setTracking] = useState<OrderTrackingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadTracking = useCallback(
    async (silent = false) => {
      if (!Number.isFinite(orderId) || orderId <= 0) {
        setErrorMessage('ID pesanan tidak valid.');
        setLoading(false);
        return;
      }

      if (!silent) {
        setLoading(true);
      }
      try {
        const res = await fetchOrderTracking(orderId);
        setTracking(res.data);
        setErrorMessage(null);
      } catch (error) {
        if (!silent) {
          setErrorMessage(extractApiErrorMessage(error, 'Gagal memuat tracking pengiriman.'));
        }
      } finally {
        setLoading(false);
      }
    },
    [orderId],
  );

  useFocusEffect(
    useCallback(() => {
      void loadTracking(false);
    }, [loadTracking]),
  );

  // shortcut: HTTP polling tiap 4 detik; upgrade ke Laravel Reverb bila jumlah kurir konkuren >100.
  useEffect(() => {
    if (!tracking || tracking.delivery_status === 'delivered') {
      return;
    }
    const timer = setInterval(() => {
      void loadTracking(true);
    }, 4000);

    return () => clearInterval(timer);
  }, [tracking, loadTracking]);

  const lifecycle: OrderLifecycleStatus =
    tracking?.lifecycle_status ??
    (tracking?.payment_status === 'unpaid' || tracking?.order_status === 'pending'
      ? 'belum_dibayar'
      : tracking?.delivery_status === 'delivered'
        ? 'diterima'
        : tracking?.delivery_status === 'on_the_way'
          ? 'diantar'
          : tracking?.delivery_status === 'picking_up'
            ? 'diambil'
            : tracking?.delivery_status === 'assigned'
              ? 'diproses'
              : 'mencari_driver');

  const statusMeta = getOrderLifecycleMeta(lifecycle, colors);
  const conditionMeta = getFoodConditionMeta(tracking?.food_condition_status, colors);
  const activeStepIndex = STEPS.findIndex((s) => s.key === lifecycle);

  return (
    <SafeAreaView className="flex-1 bg-background">
      <HStack className="items-center justify-between gap-3 bg-background px-5 py-2.5">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => router.back()}
          className="h-10 w-10 items-center justify-center rounded-full bg-muted active:opacity-75">
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </Pressable>
        <Heading size="sm" className="text-foreground">
          Lacak Pesan Antar
        </Heading>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Muat ulang tracking"
          onPress={() => void loadTracking(false)}
          className="h-10 w-10 items-center justify-center rounded-full bg-muted active:opacity-75">
          <Ionicons name="refresh" size={18} color={colors.primary} />
        </Pressable>
      </HStack>

      <Box className="px-5 pt-3">
        <OfflineBanner onRetry={() => void loadTracking(false)} />
      </Box>

      {loading ? (
        <VStack className="flex-1 items-center justify-center gap-3 p-4">
          <Spinner size="small" color={colors.primaryContainer} />
          <Text size="sm" className="text-muted-foreground">
            Memuat peta pengantaran live...
          </Text>
        </VStack>
      ) : errorMessage || !tracking ? (
        <VStack className="flex-1 items-center justify-center gap-3 p-4">
          <Text size="md" bold className="text-foreground text-center">
            {errorMessage || 'Data tracking tidak ditemukan'}
          </Text>
          <Button onPress={() => void loadTracking(false)} variant="default" size="default">
            <ButtonText size="sm">Coba Lagi</ButtonText>
          </Button>
        </VStack>
      ) : (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 16 }}>
          <VStack className="gap-6">
            <LeafletMap
              height={300}
              deliveryStatus={tracking.delivery_status}
              merchant={
                tracking.merchant
                  ? {
                      lat: tracking.merchant.latitude,
                      lng: tracking.merchant.longitude,
                      label: tracking.merchant.store_name,
                    }
                  : null
              }
              buyer={
                tracking.destination.latitude !== null && tracking.destination.longitude !== null
                  ? {
                      lat: tracking.destination.latitude,
                      lng: tracking.destination.longitude,
                      label: tracking.destination.address ?? 'Lokasi Penerima',
                    }
                  : null
              }
              driver={
                tracking.driver?.latitude !== null &&
                tracking.driver?.latitude !== undefined &&
                tracking.driver?.longitude !== null &&
                tracking.driver?.longitude !== undefined
                  ? {
                      lat: tracking.driver.latitude,
                      lng: tracking.driver.longitude,
                      label: `Kurir: ${tracking.driver.name}`,
                    }
                  : null
              }
            />

            {/* Lifecycle Stepper */}
            <Box
              className="rounded-2xl border border-border/75 bg-card p-4"
              style={{
                shadowColor: '#29211C',
                shadowOffset: { width: 0, height: 3 },
                shadowOpacity: 0.06,
                shadowRadius: 10,
                elevation: 2,
              }}>
              <VStack className="gap-3">
                <HStack className="items-center justify-between">
                  <Badge
                    className="rounded-full px-2.5 py-0.5"
                    style={{ backgroundColor: statusMeta.backgroundColor }}>
                    <BadgeText className="text-xs" style={{ color: statusMeta.textColor }}>
                      {statusMeta.label}
                    </BadgeText>
                  </Badge>
                  <Text size="xs" bold className="text-muted-foreground">
                    {tracking.qr_token}
                  </Text>
                </HStack>

                <HStack className="items-start justify-between gap-1">
                  {STEPS.map((step, idx) => {
                    const done = activeStepIndex >= idx;
                    return (
                      <VStack key={step.key} className="flex-1 items-center gap-1">
                        <Box
                          className={`h-6 w-6 rounded-full items-center justify-center ${
                            done ? 'bg-primary' : 'bg-muted'
                          }`}>
                          <Text
                            size="2xs"
                            bold
                            className={done ? 'text-primary-foreground' : 'text-muted-foreground'}>
                            {idx + 1}
                          </Text>
                        </Box>
                        <Text
                          size="2xs"
                          bold={done}
                          className={`text-center ${
                            done ? 'text-foreground' : 'text-muted-foreground'
                          }`}
                          numberOfLines={2}>
                          {step.label}
                        </Text>
                      </VStack>
                    );
                  })}
                </HStack>
              </VStack>
            </Box>

            {lifecycle === 'belum_dibayar' && (
              <PaymentHelpCard
                orderId={tracking.order_id}
                sandboxEnabled={Boolean(tracking.sandbox_payment_enabled)}
                onUpdated={() => void loadTracking(false)}
              />
            )}

            {/* Condition & Driver Info Strip */}
            <VStack className="gap-3 rounded-2xl bg-muted p-4">
                <HStack className="items-center justify-between">
                  <Heading size="sm" className="text-foreground">
                    Kondisi Paket
                  </Heading>
                  <Text size="xs" bold style={{ color: conditionMeta.textColor }}>
                    {conditionMeta.label}
                  </Text>
                </HStack>
                <Text size="xs" className="text-muted-foreground">
                  {tracking.food_condition_note ??
                    'Kurir akan memperbarui kondisi fisik paket saat mengambil dan mengantar pesanan.'}
                </Text>

                <Divider />

                <Heading size="sm" className="text-foreground">
                  Kurir &amp; Tujuan
                </Heading>

                {tracking.driver ? (
                  <HStack className="items-center justify-between">
                    <VStack>
                      <Text size="sm" bold className="text-foreground">
                        {tracking.driver.name}
                      </Text>
                      <Text size="xs" className="text-muted-foreground">
                        {tracking.driver.phone ?? 'Nomor belum tersedia'}
                      </Text>
                    </VStack>
                    {tracking.driver.phone && (
                      <Button
                        onPress={() => void Linking.openURL(`tel:${tracking.driver?.phone}`)}
                        size="sm"
                        variant="secondary"
                        className="rounded-full px-4">
                        <ButtonText size="sm">Hubungi</ButtonText>
                      </Button>
                    )}
                  </HStack>
                ) : (
                  <Text size="xs" className="text-muted-foreground">
                    {lifecycle === 'belum_dibayar'
                      ? 'Selesaikan pembayaran terlebih dahulu sebelum mencari kurir terdekat.'
                      : 'Menunggu kurir SisaRasa terdekat menerima pesanan Anda...'}
                  </Text>
                )}

                <Divider />

                <VStack className="gap-1">
                  <Text size="xs" className="text-foreground">
                    Alamat Antar: {tracking.delivery_address ?? '-'}
                  </Text>
                  <Text size="xs" className="text-muted-foreground">
                    Ongkos Kirim: {formatRupiah(tracking.delivery_fee)}
                  </Text>
                </VStack>
            </VStack>

            {lifecycle === 'diterima' && (
              <Button
                onPress={() =>
                  router.push({
                    pathname: '/orders/[id]/claim',
                    params: { id: String(tracking.order_id) },
                  })
                }
                size="lg"
                variant="outline"
                className="h-12 rounded-full">
                <ButtonText size="sm" className="text-primary dark:text-primary-strong">
                  Beri Rating &amp; Verifikasi Foto
                </ButtonText>
              </Button>
            )}
          </VStack>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
