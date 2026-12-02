import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import * as Location from 'expo-location';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LeafletMap } from '@/components/leaflet-map';
import { OfflineBanner } from '@/components/offline-banner';
import { Colors, Radius, Spacing } from '@/constants/theme';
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
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.headerRow}>
          <Text style={[styles.title, { color: colors.text }]}>Pengantaran Aktif</Text>
          {activeOrder && (
            <Pressable
              accessibilityRole="button"
              onPress={() => void handleSyncGpsNow()}
              style={[
                styles.gpsBtn,
                { backgroundColor: colors.backgroundContainer, borderColor: colors.border },
              ]}>
              <Ionicons name="locate" size={14} color={colors.primary} />
              <Text style={[styles.gpsBtnText, { color: colors.primary }]}>Sync GPS</Text>
            </Pressable>
          )}
        </View>

        <OfflineBanner onRetry={() => void loadActive()} />

        {feedback && (
          <View style={[styles.feedbackBox, { backgroundColor: colors.secondaryMuted }]}>
            <Text style={[styles.feedbackText, { color: colors.onSecondaryMuted }]}>{feedback}</Text>
          </View>
        )}

        {errorMessage && (
          <View style={[styles.feedbackBox, { backgroundColor: colors.dangerMuted }]}>
            <Text style={[styles.feedbackText, { color: colors.danger }]}>{errorMessage}</Text>
          </View>
        )}

        {loading ? (
          <View
            style={[
              styles.stateCard,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}>
            <ActivityIndicator size="small" color={colors.primaryContainer} />
            <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
              Memuat peta navigasi kurir...
            </Text>
          </View>
        ) : !activeOrder ? (
          <View
            style={[
              styles.stateCard,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}>
            <Ionicons name="map-outline" size={32} color={colors.muted} />
            <Text style={[styles.stateTitle, { color: colors.text }]}>
              Belum ada pengantaran aktif
            </Text>
            <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
              Ambil order baru di tab Order Masuk untuk mulai mengantar.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.replace('/(driver)')}
              style={[styles.primaryBtn, { backgroundColor: colors.primaryContainer }]}>
              <Text style={[styles.primaryBtnText, { color: colors.onPrimary }]}>
                Lihat Order Masuk
              </Text>
            </Pressable>
          </View>
        ) : (
          <>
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

            <View
              style={[
                styles.card,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              ]}>
              <View style={styles.rowBetween}>
                <View style={[styles.pill, { backgroundColor: statusMeta.backgroundColor }]}>
                  <Text style={[styles.pillText, { color: statusMeta.textColor }]}>
                    {statusMeta.label}
                  </Text>
                </View>
                <Text style={[styles.feeText, { color: colors.secondary }]}>
                  Ongkir {formatRupiah(activeOrder.delivery_fee)}
                </Text>
              </View>

              <Text style={[styles.orderTitle, { color: colors.text }]}>
                {activeOrder.box?.title ?? 'Surprise Box'} · {activeOrder.qr_token}
              </Text>
              <Text style={[styles.detailText, { color: colors.textSecondary }]}>
                Toko: {merchant?.store_name} ({merchant?.address ?? '-'})
              </Text>
              <Text style={[styles.detailText, { color: colors.text }]}>
                Tujuan: {activeOrder.delivery_address ?? '-'}
              </Text>
              {activeOrder.buyer && (
                <View style={styles.rowBetween}>
                  <Text style={[styles.detailText, { color: colors.textSecondary }]}>
                    Pembeli: {activeOrder.buyer.name}
                  </Text>
                  {activeOrder.buyer.phone && (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => void Linking.openURL(`tel:${activeOrder.buyer?.phone}`)}
                      style={[styles.callChip, { backgroundColor: colors.secondaryMuted }]}>
                      <Ionicons name="call-outline" size={14} color={colors.onSecondaryMuted} />
                      <Text style={[styles.callChipText, { color: colors.onSecondaryMuted }]}>
                        Telepon
                      </Text>
                    </Pressable>
                  )}
                </View>
              )}
            </View>

            {/* Food Condition Reporting Card */}
            <View
              style={[
                styles.card,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              ]}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                Laporkan Kondisi Makanan Saat Diantar
              </Text>
              <View style={styles.chipRow}>
                {CONDITION_OPTIONS.map((opt) => {
                  const active = conditionStatus === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      accessibilityRole="button"
                      onPress={() => setConditionStatus(opt.id)}
                      style={[
                        styles.condChip,
                        {
                          backgroundColor: active
                            ? colors.primaryContainer
                            : colors.backgroundContainer,
                          borderColor: active ? colors.primaryContainer : colors.border,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.condChipText,
                          { color: active ? colors.onPrimary : colors.textSecondary },
                        ]}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <TextInput
                value={conditionNote}
                onChangeText={setConditionNote}
                placeholder="Catatan kondisi kemasan/makanan untuk pembeli..."
                placeholderTextColor={colors.muted}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.backgroundContainer,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
              />

              <Pressable
                accessibilityRole="button"
                disabled={submitting}
                onPress={() => void handleAdvanceStatus(undefined)}
                style={[
                  styles.secondaryBtn,
                  { backgroundColor: colors.backgroundContainer, borderColor: colors.border },
                ]}>
                <Text style={[styles.secondaryBtnText, { color: colors.primary }]}>
                  Simpan Info Kondisi Makanan
                </Text>
              </Pressable>
            </View>

            {nextAction && (
              <Pressable
                accessibilityRole="button"
                disabled={submitting}
                onPress={() => void handleAdvanceStatus(nextAction.status)}
                style={[
                  styles.actionBtn,
                  { backgroundColor: colors.primaryContainer, opacity: submitting ? 0.65 : 1 },
                ]}>
                {submitting ? (
                  <ActivityIndicator size="small" color={colors.onPrimary} />
                ) : (
                  <Text style={[styles.actionBtnText, { color: colors.onPrimary }]}>
                    {nextAction.label}
                  </Text>
                )}
              </Pressable>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 20, fontWeight: '800' },
  gpsBtn: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: Radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  gpsBtnText: { fontSize: 12, fontWeight: '700' },
  feedbackBox: { padding: 12, borderRadius: Radius.md },
  feedbackText: { fontSize: 13, fontWeight: '600' },
  stateCard: {
    padding: Spacing.four,
    borderRadius: Radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    gap: Spacing.two,
  },
  stateTitle: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
  mutedText: { fontSize: 13, textAlign: 'center' },
  primaryBtn: {
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: Radius.pill,
    justifyContent: 'center',
  },
  primaryBtnText: { fontSize: 14, fontWeight: '700' },
  card: {
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
    gap: 8,
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.pill },
  pillText: { fontSize: 11, fontWeight: '700' },
  feeText: { fontSize: 14, fontWeight: '800' },
  orderTitle: { fontSize: 16, fontWeight: '700' },
  detailText: { fontSize: 13, lineHeight: 18 },
  callChip: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: Radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  callChipText: { fontSize: 12, fontWeight: '700' },
  cardTitle: { fontSize: 14, fontWeight: '700' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  condChip: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: Radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
  },
  condChipText: { fontSize: 12, fontWeight: '700' },
  input: {
    minHeight: 44,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13,
  },
  secondaryBtn: {
    minHeight: 44,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { fontSize: 13, fontWeight: '700' },
  actionBtn: {
    minHeight: 50,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnText: { fontSize: 15, fontWeight: '800' },
});
