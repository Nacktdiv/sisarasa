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
import { Button, ButtonSpinner, ButtonText } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Divider } from '@/components/ui/divider';
import {
  FormControl,
  FormControlLabel,
  FormControlLabelText,
} from '@/components/ui/form-control';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { Input, InputField } from '@/components/ui/input';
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
      <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
        <VStack space="md">
          <HStack className="items-center justify-between">
            <Heading size="xl" className="text-foreground">
              Pengantaran Aktif
            </Heading>
            {activeOrder && (
              <Button onPress={() => void handleSyncGpsNow()} size="sm" variant="outline">
                <Ionicons name="locate" size={14} color={colors.primary} />
                <ButtonText size="sm" className="text-primary dark:text-primary-strong">
                  Sync GPS
                </ButtonText>
              </Button>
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
            <Card className="items-center p-6">
              <VStack space="sm" className="items-center">
                <Spinner size="small" color={colors.primaryContainer} />
                <Text size="xs" className="text-muted-foreground">
                  Memuat peta navigasi kurir...
                </Text>
              </VStack>
            </Card>
          ) : !activeOrder ? (
            <Card className="items-center p-6">
              <VStack space="sm" className="items-center">
                <Ionicons name="map-outline" size={30} color={colors.muted} />
                <Text size="md" bold className="text-foreground">
                  Belum ada pengantaran aktif
                </Text>
                <Text size="xs" className="text-muted-foreground text-center">
                  Ambil order baru di tab Order Masuk untuk mulai mengantar.
                </Text>
                <Button
                  onPress={() => router.replace('/(driver)')}
                  size="default"
                  variant="default">
                  <ButtonText size="sm">Lihat Order Masuk</ButtonText>
                </Button>
              </VStack>
            </Card>
          ) : (
            <VStack space="md">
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

              {/* Order Summary */}
              <Card>
                <VStack space="xs">
                  <HStack className="items-center justify-between pb-1">
                    <Badge
                      className="px-2.5 py-0.5"
                      style={{ backgroundColor: statusMeta.backgroundColor }}>
                      <BadgeText className="text-[11px]" style={{ color: statusMeta.textColor }}>
                        {statusMeta.label}
                      </BadgeText>
                    </Badge>
                    <Text size="sm" bold className="text-secondary">
                      Ongkir {formatRupiah(activeOrder.delivery_fee)}
                    </Text>
                  </HStack>

                  <Heading size="md" className="text-foreground">
                    {activeOrder.box?.title ?? 'Surprise Box'} · {activeOrder.qr_token}
                  </Heading>
                  <Text size="xs" className="text-muted-foreground leading-4">
                    Toko: {merchant?.store_name} ({merchant?.address ?? '-'})
                  </Text>
                  <Text size="xs" className="text-foreground leading-4">
                    Tujuan: {activeOrder.delivery_address ?? '-'}
                  </Text>

                  {activeOrder.buyer && (
                    <>
                      <Divider />
                      <HStack className="items-center justify-between pt-1">
                        <Text size="xs" className="text-muted-foreground">
                          Pembeli: {activeOrder.buyer.name}
                        </Text>
                        {activeOrder.buyer.phone && (
                          <Button
                            onPress={() => void Linking.openURL(`tel:${activeOrder.buyer?.phone}`)}
                            size="sm"
                            variant="secondary">
                            <Ionicons name="call-outline" size={14} color={colors.onPrimary} />
                            <ButtonText size="sm">Telepon</ButtonText>
                          </Button>
                        )}
                      </HStack>
                    </>
                  )}
                </VStack>
              </Card>

              {/* Food Condition Form */}
              <Card>
                <VStack space="sm">
                  <Heading size="sm" className="text-foreground">
                    Kondisi Paket Saat Diantar
                  </Heading>

                  <HStack space="xs" className="flex-wrap">
                    {CONDITION_OPTIONS.map((opt) => {
                      const active = conditionStatus === opt.id;
                      return (
                        <Button
                          key={opt.id}
                          onPress={() => setConditionStatus(opt.id)}
                          size="sm"
                          variant={active ? 'default' : 'outline'}>
                          <ButtonText size="sm">{opt.label}</ButtonText>
                        </Button>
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

                  <Button
                    disabled={submitting}
                    onPress={() => void handleAdvanceStatus(undefined)}
                    size="sm"
                    variant="outline">
                    <ButtonText size="sm" className="text-primary dark:text-primary-strong">
                      Simpan Info Kondisi
                    </ButtonText>
                  </Button>
                </VStack>
              </Card>

              {nextAction && (
                <Button
                  disabled={submitting}
                  onPress={() => void handleAdvanceStatus(nextAction.status)}
                  size="lg"
                  variant="default">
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
