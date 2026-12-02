import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LeafletMap } from '@/components/leaflet-map';
import { OfflineBanner } from '@/components/offline-banner';
import { PaymentHelpCard } from '@/components/payment-help-card';
import { Colors, Radius, Spacing } from '@/constants/theme';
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

  const loadTracking = useCallback(async (silent = false) => {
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
  }, [orderId]);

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
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.topBar, { borderBottomColor: colors.border }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => router.back()}
          style={[
            styles.iconBtn,
            { backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}>
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </Pressable>
        <Text style={[styles.topTitle, { color: colors.text }]}>Lacak Pesan Antar</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Muat ulang tracking"
          onPress={() => void loadTracking(false)}
          style={[
            styles.iconBtn,
            { backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}>
          <Ionicons name="refresh" size={18} color={colors.primary} />
        </Pressable>
      </View>

      <View style={styles.bannerWrap}>
        <OfflineBanner onRetry={() => void loadTracking(false)} />
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="small" color={colors.primaryContainer} />
          <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
            Memuat peta pengantaran live...
          </Text>
        </View>
      ) : errorMessage || !tracking ? (
        <View style={styles.centerState}>
          <Ionicons name="alert-circle-outline" size={28} color={colors.danger} />
          <Text style={[styles.errorTitle, { color: colors.text }]}>
            {errorMessage || 'Data tracking tidak ditemukan'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void loadTracking(false)}
            style={[styles.primaryBtn, { backgroundColor: colors.primaryContainer }]}>
            <Text style={[styles.primaryBtnText, { color: colors.onPrimary }]}>Coba Lagi</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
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
              <Text style={[styles.tokenText, { color: colors.muted }]}>{tracking.qr_token}</Text>
            </View>

            {/* 5-stage horizontal stepper */}
            <View style={styles.stepperRow}>
              {STEPS.map((step, idx) => {
                const done = activeStepIndex >= idx;
                return (
                  <View key={step.key} style={styles.stepItem}>
                    <View
                      style={[
                        styles.stepDot,
                        {
                          backgroundColor: done ? colors.primaryContainer : colors.backgroundContainer,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.stepNum,
                          { color: done ? colors.onPrimary : colors.muted },
                        ]}>
                        {idx + 1}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.stepLabel,
                        { color: done ? colors.text : colors.muted },
                      ]}
                      numberOfLines={2}>
                      {step.label}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>

          {lifecycle === 'belum_dibayar' && (
            <PaymentHelpCard
              orderId={tracking.order_id}
              sandboxEnabled={Boolean(tracking.sandbox_payment_enabled)}
              onUpdated={() => void loadTracking(false)}
            />
          )}

          {/* Food Condition Card */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}>
            <View style={styles.rowBetween}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                Status Kondisi Makanan
              </Text>
              <View style={[styles.pill, { backgroundColor: conditionMeta.backgroundColor }]}>
                <Text style={[styles.pillText, { color: conditionMeta.textColor }]}>
                  {conditionMeta.label}
                </Text>
              </View>
            </View>
            <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
              {tracking.food_condition_note ??
                'Kurir akan memperbarui kondisi fisik paket saat mengambil dan mengantar pesanan.'}
            </Text>
          </View>

          {/* Driver & Destination Details */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Kurir &amp; Tujuan</Text>
            {tracking.driver ? (
              <View style={styles.rowBetween}>
                <View>
                  <Text style={[styles.driverName, { color: colors.text }]}>
                    {tracking.driver.name}
                  </Text>
                  <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
                    {tracking.driver.phone ?? 'Nomor belum tersedia'}
                  </Text>
                </View>
                {tracking.driver.phone && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => void Linking.openURL(`tel:${tracking.driver?.phone}`)}
                    style={[styles.callBtn, { backgroundColor: colors.secondaryMuted }]}>
                    <Ionicons name="call-outline" size={16} color={colors.onSecondaryMuted} />
                    <Text style={[styles.callBtnText, { color: colors.onSecondaryMuted }]}>
                      Hubungi
                    </Text>
                  </Pressable>
                )}
              </View>
            ) : (
              <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
                {lifecycle === 'belum_dibayar'
                  ? 'Selesaikan pembayaran terlebih dahulu sebelum mencari kurir terdekat.'
                  : 'Menunggu kurir SisaRasa terdekat menerima pesanan Anda...'}
              </Text>
            )}

            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <Text style={[styles.bodyText, { color: colors.text }]}>
              Alamat Antar: {tracking.delivery_address ?? '-'}
            </Text>
            <Text style={[styles.bodyText, { color: colors.muted }]}>
              Ongkos Kirim: {formatRupiah(tracking.delivery_fee)}
            </Text>
          </View>

          {lifecycle === 'diterima' && (
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: '/orders/[id]/claim',
                  params: { id: String(tracking.order_id) },
                })
              }
              style={[
                styles.claimBtn,
                { backgroundColor: colors.backgroundContainer, borderColor: colors.border },
              ]}>
              <Ionicons name="star-outline" size={16} color={colors.primary} />
              <Text style={[styles.claimBtnText, { color: colors.primary }]}>
                Beri Rating &amp; Verifikasi Foto Pesanan
              </Text>
            </Pressable>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderBottomWidth: 1,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  bannerWrap: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.two,
  },
  errorTitle: {
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  mutedText: { fontSize: 13 },
  primaryBtn: {
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: Radius.pill,
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  content: {
    padding: Spacing.three,
    gap: Spacing.three,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
    gap: 10,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  tokenText: {
    fontSize: 12,
    fontWeight: '700',
  },
  stepperRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 4,
    marginTop: 4,
  },
  stepItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  stepDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNum: {
    fontSize: 11,
    fontWeight: '800',
  },
  stepLabel: {
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  driverName: {
    fontSize: 15,
    fontWeight: '700',
  },
  bodyText: {
    fontSize: 13,
    lineHeight: 19,
  },
  callBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  callBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    marginVertical: 2,
  },
  claimBtn: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: Radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  claimBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
