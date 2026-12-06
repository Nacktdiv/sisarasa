import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import * as Location from 'expo-location';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';

import { LeafletMap } from '@/components/leaflet-map';
import { OfflineBanner } from '@/components/offline-banner';
import { Alert, AlertText } from '@/components/ui/alert';
import { Badge, BadgeText } from '@/components/ui/badge';
import { Box } from '@/components/ui/box';
import { Button, ButtonSpinner, ButtonText } from '@/components/ui/button';
import { Divider } from '@/components/ui/divider';
import {
  FormControl,
  FormControlLabel,
  FormControlLabelText,
} from '@/components/ui/form-control';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { Input, InputField } from '@/components/ui/input';
import { Pressable } from '@/components/ui/pressable';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Spinner } from '@/components/ui/spinner';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { Colors } from '@/constants/theme';
import { formatRupiah, getDeliveryStatusMeta } from '@/lib/format';
import {
  driverUpdateLocation,
  driverUpdateStatus,
  extractApiErrorMessage,
  fetchDriverActiveOrders,
} from '@/services/api';
import type { DeliveryStatus, FoodConditionStatus, Order } from '@/types/sisarasa';

const CONDITION_OPTIONS: { id: FoodConditionStatus; label: string }[] = [
  { id: 'good', label: 'Utuh & Aman' },
  { id: 'fragile', label: 'Hati-hati' },
  { id: 'leaking_risk', label: 'Kemasan Rentan' },
];

export default function DriverActiveDeliveryScreen() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [driverCoords, setDriverCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [conditionStatus, setConditionStatus] = useState<FoodConditionStatus>('good');
  const [conditionNote, setConditionNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadActive = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetchDriverActiveOrders();
      const current = res.data.find((o) => o.delivery_status && o.delivery_status !== 'delivered') ?? null;
      setActiveOrder(current);
      if (current) {
        if (current.food_condition_status) {
          setConditionStatus(current.food_condition_status);
        }
        setConditionNote(current.food_condition_note ?? '');
        if (current.driver_latitude !== null && current.driver_longitude !== null) {
          setDriverCoords({ lat: current.driver_latitude, lng: current.driver_longitude });
        }
      }
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Gagal memuat tugas pengantaran aktif.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadActive();
    }, [loadActive]),
  );

  // Stream live GPS position to backend while driver has an active order.
  useEffect(() => {
    if (!activeOrder || activeOrder.delivery_status === 'delivered') {
      return;
    }

    let cancelled = false;
    let subscription: Location.LocationSubscription | null = null;

    void (async () => {
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status !== 'granted' || cancelled) {
          return;
        }
        subscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Balanced,
            timeInterval: 5000,
            distanceInterval: 15,
          },
          (loc) => {
            if (cancelled) {
              return;
            }
            const next = {
              lat: Number(loc.coords.latitude.toFixed(6)),
              lng: Number(loc.coords.longitude.toFixed(6)),
            };
            setDriverCoords(next);
            void driverUpdateLocation(activeOrder.id, next.lat, next.lng).catch(() => {});
          },
        );
      } catch {
        // Fallback when device GPS watcher is unavailable in browser/emulator.
      }
    })();

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [activeOrder]);

  const handleAdvanceStatus = async (
    nextStatus?: Extract<DeliveryStatus, 'picking_up' | 'on_the_way' | 'delivered'>,
  ) => {
    if (!activeOrder || submitting) {
      return;
    }
    setSubmitting(true);
    setErrorMessage(null);
    setFeedback(null);
    try {
      const updated = await driverUpdateStatus(activeOrder.id, {
        delivery_status: nextStatus,
        food_condition_status: conditionStatus,
        food_condition_note: conditionNote,
        latitude: driverCoords?.lat,
        longitude: driverCoords?.lng,
      });

      if (updated.delivery_status === 'delivered') {
        setActiveOrder(null);
        setFeedback('Pengantaran selesai! Hadiah pembeli & ongkir tercatat.');
      } else {
        setActiveOrder(updated);
        setFeedback(nextStatus ? 'Status pengantaran diperbarui.' : 'Kondisi makanan terkirim.');
      }
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Gagal memperbarui status pengantaran.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSyncGpsNow = async () => {
    if (!activeOrder) {
      return;
    }
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setErrorMessage('Izin GPS belum diaktifkan.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const next = {
        lat: Number(pos.coords.latitude.toFixed(6)),
        lng: Number(pos.coords.longitude.toFixed(6)),
      };
      setDriverCoords(next);
      const updated = await driverUpdateLocation(activeOrder.id, next.lat, next.lng);
      setActiveOrder(updated);
      setFeedback('Koordinat GPS kurir berhasil disinkronkan.');
    } catch {
      setErrorMessage('Tidak dapat membaca GPS saat ini.');
    }
  };

  const merchant = activeOrder?.box?.merchant;
  const statusMeta = getDeliveryStatusMeta(activeOrder?.delivery_status, colors);

  const nextAction: {
    status: Extract<DeliveryStatus, 'picking_up' | 'on_the_way' | 'delivered'>;
    label: string;
  } | null =
    activeOrder?.delivery_status === 'assigned'
      ? { status: 'picking_up', label: 'Ambil Paket di Outlet (Diambil)' }
      : activeOrder?.delivery_status === 'picking_up'
        ? { status: 'on_the_way', label: 'Mulai Antar ke Pembeli (Diantar)' }
        : activeOrder?.delivery_status === 'on_the_way'
          ? { status: 'delivered', label: 'Pesanan Diterima Pembeli (Selesai)' }
          : null;

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
        <VStack space="lg">
          <HStack className="items-center justify-between">
            <Heading size="xl" className="text-foreground">
              Pengantaran Aktif
            </Heading>
            {activeOrder && (
              <Pressable
                accessibilityRole="button"
                onPress={() => void handleSyncGpsNow()}
                className="min-h-[36px] items-center justify-center rounded-full bg-muted px-4 active:opacity-75">
                <Text size="xs" bold className="text-primary dark:text-primary-strong">
                  Sync GPS
                </Text>
              </Pressable>
            )}
          </HStack>

          <OfflineBanner onRetry={() => void loadActive()} />

          {feedback && (
            <Alert variant="success">
              <AlertText className="text-xs">{feedback}</AlertText>
            </Alert>
          )}

          {errorMessage && (
            <Alert variant="destructive">
              <AlertText className="text-xs">{errorMessage}</AlertText>
            </Alert>
          )}

          {loading ? (
            <VStack space="sm" className="items-center py-12">
              <Spinner size="small" color={colors.primaryContainer} />
              <Text size="xs" className="text-muted-foreground">
                Memuat peta navigasi kurir...
              </Text>
            </VStack>
          ) : !activeOrder ? (
            <VStack space="sm" className="items-center py-10">
              <Box className="h-14 w-14 items-center justify-center rounded-full bg-muted">
                <Ionicons name="navigate-outline" size={24} color={colors.primary} />
              </Box>
              <Text size="md" bold className="text-foreground">
                Belum ada pengantaran aktif
              </Text>
              <Text size="xs" className="px-4 text-center text-muted-foreground">
                Ambil order baru di tab Order Masuk untuk mulai mengantar.
              </Text>
              <Button
                onPress={() => router.replace('/(driver)')}
                size="default"
                variant="default"
                className="h-11 rounded-full px-6">
                <ButtonText size="sm">Lihat Order Masuk</ButtonText>
              </Button>
            </VStack>
          ) : (
            <VStack space="lg">
              <LeafletMap
                height={280}
                deliveryStatus={activeOrder.delivery_status}
                merchant={
                  merchant
                    ? { lat: merchant.latitude, lng: merchant.longitude, label: merchant.store_name }
                    : null
                }
                buyer={
                  activeOrder.delivery_latitude !== null && activeOrder.delivery_longitude !== null
                    ? {
                        lat: activeOrder.delivery_latitude,
                        lng: activeOrder.delivery_longitude,
                        label: activeOrder.delivery_address ?? 'Lokasi Pembeli',
                      }
                    : null
                }
                driver={
                  driverCoords
                    ? { lat: driverCoords.lat, lng: driverCoords.lng, label: 'Posisi Anda' }
                    : merchant
                      ? { lat: merchant.latitude, lng: merchant.longitude, label: 'Posisi Awal' }
                      : null
                }
              />

              {/* Order Summary Strip */}
              <VStack space="sm" className="rounded-2xl bg-muted p-4">
                <HStack className="items-center justify-between">
                  <Badge
                    className="rounded-full px-2.5 py-0.5"
                    style={{ backgroundColor: statusMeta.backgroundColor }}>
                    <BadgeText className="text-xs" style={{ color: statusMeta.textColor }}>
                      {statusMeta.label}
                    </BadgeText>
                  </Badge>
                  <Text size="sm" bold className="text-foreground">
                    Ongkir {formatRupiah(activeOrder.delivery_fee)}
                  </Text>
                </HStack>

                <Heading size="md" className="text-foreground">
                  {activeOrder.box?.title ?? 'Surprise Box'} · {activeOrder.qr_token}
                </Heading>
                <Text size="xs" className="leading-4 text-muted-foreground">
                  Toko: {merchant?.store_name} ({merchant?.address ?? '-'})
                </Text>
                <Text size="xs" className="leading-4 text-foreground">
                  Tujuan: {activeOrder.delivery_address ?? '-'}
                </Text>

                {activeOrder.buyer && (
                  <>
                    <Divider />
                    <HStack className="items-center justify-between">
                      <Text size="xs" className="text-muted-foreground">
                        Pembeli: {activeOrder.buyer.name}
                      </Text>
                      {activeOrder.buyer.phone && (
                        <Button
                          onPress={() => void Linking.openURL(`tel:${activeOrder.buyer?.phone}`)}
                          size="sm"
                          variant="secondary"
                          className="rounded-full px-4">
                          <ButtonText size="sm">Telepon</ButtonText>
                        </Button>
                      )}
                    </HStack>
                  </>
                )}
              </VStack>

              {/* Food Condition Form */}
              <Box
                className="rounded-2xl border border-border/75 bg-card p-4"
                style={{
                  shadowColor: '#29211C',
                  shadowOffset: { width: 0, height: 3 },
                  shadowOpacity: 0.06,
                  shadowRadius: 10,
                  elevation: 2,
                }}>
                <VStack space="sm">
                  <Heading size="sm" className="text-foreground">
                    Kondisi Paket Saat Diantar
                  </Heading>

                  <HStack space="xs" className="flex-wrap gap-y-2">
                    {CONDITION_OPTIONS.map((opt) => {
                      const active = conditionStatus === opt.id;
                      return (
                        <Pressable
                          key={opt.id}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          onPress={() => setConditionStatus(opt.id)}
                          className={
                            active
                              ? 'min-h-[36px] items-center justify-center rounded-full bg-primary px-4 active:opacity-80'
                              : 'min-h-[36px] items-center justify-center rounded-full bg-muted px-4 active:opacity-80'
                          }>
                          <Text
                            size="xs"
                            bold
                            className={active ? 'text-primary-foreground' : 'text-foreground'}>
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </HStack>

                  <FormControl>
                    <FormControlLabel>
                      <FormControlLabelText>Catatan Kondisi</FormControlLabelText>
                    </FormControlLabel>
                    <Input>
                      <InputField
                        value={conditionNote}
                        onChangeText={setConditionNote}
                        placeholder="Catatan kemasan/makanan untuk pembeli..."
                        placeholderTextColor={colors.muted}
                      />
                    </Input>
                  </FormControl>

                  <Pressable
                    accessibilityRole="button"
                    disabled={submitting}
                    onPress={() => void handleAdvanceStatus(undefined)}
                    className="min-h-[40px] items-center justify-center rounded-full bg-muted px-4 active:opacity-75">
                    <Text size="xs" bold className="text-primary dark:text-primary-strong">
                      Simpan Info Kondisi
                    </Text>
                  </Pressable>
                </VStack>
              </Box>

              {nextAction && (
                <Button
                  disabled={submitting}
                  onPress={() => void handleAdvanceStatus(nextAction.status)}
                  size="lg"
                  variant="default"
                  className="h-12 rounded-full">
                  {submitting && <ButtonSpinner color={colors.onPrimary} />}
                  <ButtonText>{nextAction.label}</ButtonText>
                </Button>
              )}
            </VStack>
          )}
        </VStack>
      </ScrollView>
    </SafeAreaView>
  );
}
