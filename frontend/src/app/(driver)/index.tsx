import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OfflineBanner } from '@/components/offline-banner';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { formatRupiah, getEdibilityMeta } from '@/lib/format';
import {
  driverAcceptOrder,
  extractApiErrorMessage,
  fetchDriverAvailableOrders,
} from '@/services/api';
import type { Order } from '@/types/sisarasa';

export default function DriverIncomingOrdersScreen() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const { user } = useAuth();

  const [online, setOnline] = useState(true);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [acceptingId, setAcceptingId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadJobs = useCallback(async () => {
    if (!online) {
      setOrders([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetchDriverAvailableOrders();
      setOrders(res.data);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Gagal memuat daftar pengantaran masuk.'));
    } finally {
      setLoading(false);
    }
  }, [online]);

  useFocusEffect(
    useCallback(() => {
      void loadJobs();
    }, [loadJobs]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadJobs();
    setRefreshing(false);
  }, [loadJobs]);

  const handleAcceptOrder = async (orderId: number) => {
    setAcceptingId(orderId);
    setErrorMessage(null);
    try {
      let coords: { lat: number; lng: number } | undefined;
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status === 'granted') {
          const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        }
      } catch {
        // Accept even if simulator GPS times out.
      }

      await driverAcceptOrder(orderId, coords);
      router.replace('/(driver)/active');
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Order tidak dapat diambil lagi.'));
      await loadJobs();
    } finally {
      setAcceptingId(null);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primaryContainer}
          />
        }>
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <Image
              source={require('../../../assets/images/brand-logo.png')}
              style={styles.logo}
              contentFit="contain"
              accessibilityLabel="Logo SisaRasa"
            />
            <View>
              <Text style={[styles.title, { color: colors.primary }]}>SisaRasa Kurir</Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                {user?.name ?? 'Driver'} · Kota Kediri
              </Text>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => setOnline((prev) => !prev)}
            style={[
              styles.statusBtn,
              {
                backgroundColor: online ? colors.secondaryMuted : colors.backgroundContainer,
                borderColor: online ? colors.secondary : colors.border,
              },
            ]}>
            <View
              style={[
                styles.dot,
                { backgroundColor: online ? colors.secondary : colors.muted },
              ]}
            />
            <Text
              style={[
                styles.statusText,
                { color: online ? colors.onSecondaryMuted : colors.textSecondary },
              ]}>
              {online ? 'On Bid' : 'Istirahat'}
            </Text>
          </Pressable>
        </View>

        <OfflineBanner onRetry={() => void loadJobs()} />

        {errorMessage && (
          <View style={[styles.errorBox, { backgroundColor: colors.dangerMuted }]}>
            <Ionicons name="alert-circle" size={18} color={colors.danger} />
            <Text style={[styles.errorText, { color: colors.danger }]}>{errorMessage}</Text>
          </View>
        )}

        {!online ? (
          <View
            style={[
              styles.stateCard,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}>
            <Ionicons name="pause-circle-outline" size={32} color={colors.muted} />
            <Text style={[styles.stateTitle, { color: colors.text }]}>
              Status Anda Sedang Istirahat
            </Text>
            <Text style={[styles.stateDesc, { color: colors.textSecondary }]}>
              Aktifkan tombol On Bid di pojok kanan atas untuk menerima order pengantaran baru.
            </Text>
          </View>
        ) : loading ? (
          <View
            style={[
              styles.stateCard,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}>
            <ActivityIndicator size="small" color={colors.primaryContainer} />
            <Text style={[styles.stateDesc, { color: colors.textSecondary }]}>
              Mencari tugas pengantaran di sekitar Anda...
            </Text>
          </View>
        ) : orders.length === 0 ? (
          <View
            style={[
              styles.stateCard,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}>
            <Ionicons name="bicycle-outline" size={32} color={colors.muted} />
            <Text style={[styles.stateTitle, { color: colors.text }]}>
              Belum ada order delivery masuk
            </Text>
            <Text style={[styles.stateDesc, { color: colors.textSecondary }]}>
              Tarik layar ke bawah untuk menyegarkan antrean pesanan siap antar.
            </Text>
          </View>
        ) : (
          orders.map((order) => {
            const merchant = order.box?.merchant;
            const edibility = getEdibilityMeta(
              order.box?.edibility_status,
              order.box?.quality_score,
              colors,
            );
            const busy = acceptingId === order.id;

            return (
              <View
                key={order.id}
                style={[
                  styles.jobCard,
                  { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                ]}>
                <View style={styles.rowBetween}>
                  <View style={[styles.badge, { backgroundColor: edibility.backgroundColor }]}>
                    <Text style={[styles.badgeText, { color: edibility.textColor }]}>
                      {edibility.shortLabel}
                    </Text>
                  </View>
                  <Text style={[styles.feeText, { color: colors.secondary }]}>
                    Ongkir +{formatRupiah(order.delivery_fee)}
                  </Text>
                </View>

                <Text style={[styles.boxTitle, { color: colors.text }]}>
                  {order.box?.title ?? 'Surprise Box'} ({order.qr_token})
                </Text>

                <View style={[styles.routeBox, { backgroundColor: colors.backgroundContainer }]}>
                  <View style={styles.routeLine}>
                    <Ionicons name="storefront" size={15} color={colors.primary} />
                    <Text style={[styles.routeText, { color: colors.text }]}>
                      Ambil: {merchant?.store_name} — {merchant?.address ?? 'Outlet Kota Kediri'}
                    </Text>
                  </View>
                  <View style={styles.routeLine}>
                    <Ionicons name="location" size={15} color={colors.secondary} />
                    <Text style={[styles.routeText, { color: colors.text }]}>
                      Antar: {order.delivery_address ?? 'Alamat Pembeli'}
                    </Text>
                  </View>
                  {order.delivery_notes && (
                    <Text style={[styles.noteText, { color: colors.textSecondary }]}>
                      Catatan: {order.delivery_notes}
                    </Text>
                  )}
                </View>

                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() => void handleAcceptOrder(order.id)}
                  style={[
                    styles.acceptBtn,
                    { backgroundColor: colors.primaryContainer, opacity: busy ? 0.65 : 1 },
                  ]}>
                  {busy ? (
                    <ActivityIndicator size="small" color={colors.onPrimary} />
                  ) : (
                    <>
                      <Ionicons name="checkmark-circle-outline" size={18} color={colors.onPrimary} />
                      <Text style={[styles.acceptText, { color: colors.onPrimary }]}>
                        Ambil Tugas Pengantaran
                      </Text>
                    </>
                  )}
                </Pressable>
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 38, height: 38, borderRadius: 19 },
  title: { fontSize: 19, fontWeight: '800' },
  subtitle: { fontSize: 12, fontWeight: '600' },
  statusBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontSize: 12, fontWeight: '700' },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: Radius.md,
  },
  errorText: { flex: 1, fontSize: 13, fontWeight: '600' },
  stateCard: {
    padding: Spacing.four,
    borderRadius: Radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    gap: Spacing.two,
  },
  stateTitle: { fontSize: 15, fontWeight: '700', textAlign: 'center' },
  stateDesc: { fontSize: 13, textAlign: 'center', lineHeight: 19 },
  jobCard: {
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
    gap: 10,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.pill },
  badgeText: { fontSize: 11, fontWeight: '700' },
  feeText: { fontSize: 15, fontWeight: '800' },
  boxTitle: { fontSize: 16, fontWeight: '700' },
  routeBox: { padding: 12, borderRadius: Radius.md, gap: 8 },
  routeLine: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  routeText: { flex: 1, fontSize: 13, fontWeight: '600', lineHeight: 18 },
  noteText: { fontSize: 12, fontStyle: 'italic' },
  acceptBtn: {
    minHeight: 48,
    borderRadius: Radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  acceptText: { fontSize: 14, fontWeight: '700' },
});
