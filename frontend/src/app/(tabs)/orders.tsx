import { Ionicons } from '@expo/vector-icons';
import { Link, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OfflineBanner } from '@/components/offline-banner';
import { PaymentHelpCard } from '@/components/payment-help-card';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import {
  formatDateTimeId,
  formatPickupWindow,
  formatRupiah,
  getClaimStatusMeta,
  getFoodConditionMeta,
  getOrderLifecycleMeta,
  resolveOrderLifecycleStatus,
} from '@/lib/format';
import { extractApiErrorMessage, fetchOrders } from '@/services/api';
import type { Order } from '@/types/sisarasa';

export default function OrdersScreen() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const { user, loading: authLoading } = useAuth();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    if (!user) {
      setOrders([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    try {
      const response = await fetchOrders();
      setOrders(response.data);
    } catch (error) {
      setErrorMessage(
        extractApiErrorMessage(error, 'Gagal memuat tiket pesanan Anda.'),
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      if (!authLoading) {
        void loadOrders();
      }
    }, [authLoading, loadOrders]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadOrders();
    setRefreshing(false);
  }, [loadOrders]);

  const handleCopyOrShareToken = async (token: string) => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(token);
        setCopiedToken(token);
        setTimeout(() => setCopiedToken((prev) => (prev === token ? null : prev)), 2000);
        return;
      } catch {
        // Fallback to native Share sheet below.
      }
    }
    try {
      await Share.share({ message: `Token Pengambilan SisaRasa: ${token}` });
    } catch {
      // Cancelled by user.
    }
  };

  const handleOpenDirections = (lat: number, lng: number) => {
    const url = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    void Linking.openURL(url).catch(() => {
      setErrorMessage('Tidak dapat membuka aplikasi peta pada perangkat ini.');
    });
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
        <Text style={[styles.title, { color: colors.text }]}>Tiket Self-Pickup</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Tunjukkan QR Code atau kode token pesanan kepada kasir mitra saat mengambil Surprise Box.
        </Text>

        <OfflineBanner onRetry={() => void loadOrders()} />

        {!authLoading && !user ? (
          <View
            style={[
              styles.stateCard,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}>
            <Ionicons name="ticket-outline" size={28} color={colors.primary} />
            <Text style={[styles.stateTitle, { color: colors.text }]}>
              Masuk untuk melihat tiket Anda
            </Text>
            <Text style={[styles.stateDesc, { color: colors.textSecondary }]}>
              Riwayat pembelian dan QR Code self-pickup tersimpan aman pada akun Food Hero Anda.
            </Text>
            <Link href="/login" asChild>
              <Pressable
                accessibilityRole="button"
                style={StyleSheet.flatten([styles.primaryBtn, { backgroundColor: colors.primaryContainer }])}>
                <Text style={[styles.primaryBtnText, { color: colors.onPrimary }]}>
                  Masuk Akun Food Hero
                </Text>
              </Pressable>
            </Link>
          </View>
        ) : loading ? (
          <View
            style={[
              styles.stateCard,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}>
            <ActivityIndicator size="small" color={colors.primaryContainer} />
            <Text style={[styles.stateDesc, { color: colors.textSecondary }]}>
              Memuat daftar tiket pesanan...
            </Text>
          </View>
        ) : errorMessage ? (
          <View
            style={[
              styles.stateCard,
              { backgroundColor: colors.dangerMuted, borderColor: colors.border },
            ]}>
            <Ionicons name="alert-circle-outline" size={26} color={colors.danger} />
            <Text style={[styles.stateTitle, { color: colors.text }]}>
              Gagal Memuat Tiket
            </Text>
            <Text style={[styles.stateDesc, { color: colors.textSecondary }]}>
              {errorMessage}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void loadOrders()}
              style={[styles.primaryBtn, { backgroundColor: colors.primaryContainer }]}>
              <Text style={[styles.primaryBtnText, { color: colors.onPrimary }]}>Coba Lagi</Text>
            </Pressable>
          </View>
        ) : orders.length === 0 ? (
          <View
            style={[
              styles.stateCard,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}>
            <Ionicons name="bag-outline" size={28} color={colors.muted} />
            <Text style={[styles.stateTitle, { color: colors.text }]}>
              Belum ada tiket pesanan
            </Text>
            <Text style={[styles.stateDesc, { color: colors.textSecondary }]}>
              Pilih Surprise Box di tab Jelajah untuk mendapatkan QR Code pengambilan.
            </Text>
            <Link href="/(tabs)" asChild>
              <Pressable
                accessibilityRole="button"
                style={StyleSheet.flatten([styles.primaryBtn, { backgroundColor: colors.primaryContainer }])}>
                <Text style={[styles.primaryBtnText, { color: colors.onPrimary }]}>
                  Cari Surprise Box
                </Text>
              </Pressable>
            </Link>
          </View>
        ) : (
          orders.map((order) => {
            const isDelivery = order.fulfillment_type === 'delivery';
            const lifecycle = resolveOrderLifecycleStatus(order);
            const statusMeta = getOrderLifecycleMeta(lifecycle, colors);
            const conditionMeta = isDelivery
              ? getFoodConditionMeta(order.food_condition_status, colors)
              : null;
            const merchant = order.box?.merchant;
            const isUnpaid = order.payment_status === 'unpaid';
            const showQr = !isDelivery && order.payment_status === 'paid' && order.order_status === 'paid';

            return (
              <View
                key={order.id}
                style={[
                  styles.ticketCard,
                  { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                ]}>
                <View style={styles.ticketHeader}>
                  <View style={styles.ticketBadgeRow}>
                    <View
                      style={[
                        styles.statusPill,
                        { backgroundColor: statusMeta.backgroundColor },
                      ]}>
                      <Text style={[styles.statusText, { color: statusMeta.textColor }]}>
                        {statusMeta.label}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.statusPill,
                        { backgroundColor: colors.backgroundContainer },
                      ]}>
                      <Text style={[styles.statusText, { color: colors.textSecondary }]}>
                        {isDelivery ? 'Pesan Antar' : 'Self-Pickup'}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.paidText, { color: colors.primary }]}>
                    {formatRupiah(order.total_paid)}
                  </Text>
                </View>

                <Text style={[styles.storeName, { color: colors.secondary }]}>
                  {merchant?.store_name ?? 'Mitra SisaRasa'}
                </Text>
                <Text style={[styles.boxTitle, { color: colors.text }]}>
                  {order.box?.title ?? 'Surprise Box'}
                </Text>

                {isDelivery && (
                  <View
                    style={[
                      styles.deliverySummaryBox,
                      { backgroundColor: colors.backgroundContainer, borderColor: colors.border },
                    ]}>
                    {order.delivery_address && (
                      <Text style={[styles.safetyDetail, { color: colors.text }]}>
                        Antar ke: {order.delivery_address}
                      </Text>
                    )}
                    {conditionMeta && (
                      <View style={styles.conditionRow}>
                        <Text style={[styles.safetyTitle, { color: colors.primary }]}>
                          Kondisi Paket:
                        </Text>
                        <View
                          style={[
                            styles.statusPill,
                            { backgroundColor: conditionMeta.backgroundColor },
                          ]}>
                          <Text style={[styles.statusText, { color: conditionMeta.textColor }]}>
                            {conditionMeta.label}
                          </Text>
                        </View>
                      </View>
                    )}
                    {order.food_condition_note && (
                      <Text style={[styles.safetyDetail, { color: colors.textSecondary }]}>
                        {order.food_condition_note}
                      </Text>
                    )}
                    {order.payment_status === 'paid' ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() =>
                          router.push({
                            pathname: '/orders/[id]/tracking',
                            params: { id: String(order.id) },
                          })
                        }
                        style={[
                          styles.trackBtn,
                          { backgroundColor: colors.primaryContainer },
                        ]}>
                        <Ionicons name="map-outline" size={16} color={colors.onPrimary} />
                        <Text style={[styles.trackBtnText, { color: colors.onPrimary }]}>
                          Pantau Live di Peta Leaflet
                        </Text>
                      </Pressable>
                    ) : (
                      <Text style={[styles.safetyDetail, { color: colors.accent }]}>
                        Selesaikan pembayaran terlebih dahulu agar pesanan diteruskan ke driver.
                      </Text>
                    )}
                  </View>
                )}

                {isUnpaid && (
                  <PaymentHelpCard
                    orderId={order.id}
                    lockedUntil={order.locked_until}
                    sandboxEnabled={Boolean(order.sandbox_payment_enabled)}
                    onUpdated={(updatedOrder) => {
                      setOrders((prev) =>
                        prev.map((row) => (row.id === updatedOrder.id ? updatedOrder : row)),
                      );
                    }}
                  />
                )}

                {showQr && (
                  <View
                    style={{
                      borderTopWidth: 1,
                      borderTopColor: colors.border,
                      borderStyle: 'dashed',
                      paddingTop: 14,
                      gap: 12,
                    }}>
                    <View
                      style={[
                        styles.qrWrapper,
                        {
                          borderColor: colors.border,
                          backgroundColor: '#FFFFFF',
                          padding: 16,
                          borderRadius: 18,
                        },
                      ]}>
                      <QRCode value={order.qr_token} size={172} />
                      <Text
                        style={{
                          marginTop: 8,
                          fontSize: 11,
                          fontWeight: '600',
                          color: colors.muted,
                        }}>
                        Tunjukkan QR atau Kode PIN ke kasir outlet
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.tokenRow,
                        {
                          backgroundColor: '#FFF1EA',
                          borderWidth: 1,
                          borderColor: '#EADAD2',
                          borderRadius: 14,
                          paddingHorizontal: 14,
                          paddingVertical: 10,
                        },
                      ]}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text
                          style={{
                            fontSize: 10,
                            fontWeight: '700',
                            letterSpacing: 0.6,
                            color: colors.muted,
                            textTransform: 'uppercase',
                          }}>
                          KODE PIN PENGAMBILAN
                        </Text>
                        <Text
                          style={[
                            styles.tokenText,
                            { color: colors.text, fontSize: 16, fontWeight: '800', letterSpacing: 0.4 },
                          ]}>
                          {order.qr_token}
                        </Text>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => void handleCopyOrShareToken(order.qr_token)}
                        style={[
                          styles.copyBtn,
                          {
                            backgroundColor: colors.backgroundElement,
                            borderColor: colors.border,
                            paddingHorizontal: 12,
                            paddingVertical: 8,
                            borderRadius: 999,
                          },
                        ]}>
                        <Ionicons name="copy-outline" size={14} color={colors.primary} />
                        <Text style={[styles.copyText, { color: colors.primary, fontWeight: '700' }]}>
                          {copiedToken === order.qr_token ? 'Tersalin' : 'Salin'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                )}

                {order.order_status === 'picked_up' && order.picked_up_at && (
                  <View style={[styles.warningBox, { backgroundColor: colors.primaryMuted }]}>
                    <Text style={[styles.warningText, { color: colors.onPrimaryMuted }]}>
                      Diterima pada {formatDateTimeId(order.picked_up_at)} · Token {order.qr_token}
                    </Text>
                  </View>
                )}

                {(order.box?.produced_at || order.box?.storage_condition_label || order.box?.packed_at || order.box?.best_before) && (
                  <View style={[styles.safetyBox, { backgroundColor: colors.backgroundContainer }]}>
                    <Text style={[styles.safetyTitle, { color: colors.primary }]}>
                      Info Kesegaran &amp; Keamanan Pangan
                    </Text>
                    <Text style={[styles.safetyDetail, { color: colors.text }]}>
                      {order.box?.produced_at
                        ? `Dibuat: ${formatDateTimeId(order.box.produced_at)}`
                        : `Dikemas: ${formatDateTimeId(order.box?.packed_at ?? null)}`}
                      {order.box?.storage_condition_label
                        ? ` · Simpan: ${order.box.storage_condition_label}`
                        : ''}
                      {order.box?.best_before
                        ? ` · Baik sebelum: ${formatDateTimeId(order.box.best_before)}`
                        : ''}
                    </Text>
                  </View>
                )}

                {order.quality_claim && (() => {
                  const claimMeta = getClaimStatusMeta(order.quality_claim.claim_status, colors);
                  const aiSummary =
                    typeof order.quality_claim.ai_verdict_json?.summary === 'string'
                      ? order.quality_claim.ai_verdict_json.summary
                      : null;

                  return (
                    <View
                      style={[
                        styles.claimBox,
                        {
                          backgroundColor: colors.backgroundContainer,
                          borderColor: colors.border,
                        },
                      ]}>
                      <View style={styles.claimHeaderRow}>
                        <Text style={[styles.claimTitle, { color: colors.text }]}>
                          Klaim Kualitas
                        </Text>
                        <View
                          style={[
                            styles.statusPill,
                            { backgroundColor: claimMeta.backgroundColor },
                          ]}>
                          <Text style={[styles.statusText, { color: claimMeta.textColor }]}>
                            {claimMeta.label}
                          </Text>
                        </View>
                      </View>
                      <Text style={[styles.safetyDetail, { color: colors.textSecondary }]}>
                        {aiSummary ?? 'Bukti foto diterima dan sedang dievaluasi AI.'}
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() =>
                          router.push({
                            pathname: '/orders/[id]/claim',
                            params: { id: String(order.id) },
                          })
                        }
                        style={[
                          styles.claimActionBtn,
                          {
                            backgroundColor: colors.backgroundElement,
                            borderColor: colors.border,
                          },
                        ]}>
                        <Ionicons name="document-text-outline" size={15} color={colors.primary} />
                        <Text style={[styles.mapBtnText, { color: colors.primary }]}>
                          {order.quality_claim.rating
                            ? `Ulasan ★ ${order.quality_claim.rating}/5 · Detail`
                            : 'Lihat Detail Verifikasi'}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })()}

                {resolveOrderLifecycleStatus(order) === 'diterima' && !order.quality_claim && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      router.push({
                        pathname: '/orders/[id]/claim',
                        params: { id: String(order.id) },
                      })
                    }
                    style={[
                      styles.claimTriggerBtn,
                      {
                        backgroundColor: colors.backgroundContainer,
                        borderColor: colors.border,
                      },
                    ]}>
                    <Ionicons name="star-outline" size={16} color={colors.primary} />
                    <Text style={[styles.claimTriggerText, { color: colors.primary }]}>
                      Beri Rating &amp; Verifikasi Foto
                    </Text>
                  </Pressable>
                )}

                {merchant && (
                  <View style={styles.footerActions}>
                    <Text style={[styles.pickupWindowText, { color: colors.textSecondary }]}>
                      Ambil: {formatPickupWindow(merchant.pickup_start_time, merchant.pickup_end_time)}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => handleOpenDirections(merchant.latitude, merchant.longitude)}
                      style={[
                        styles.mapBtn,
                        {
                          backgroundColor: colors.backgroundContainer,
                          borderColor: colors.border,
                        },
                      ]}>
                      <Ionicons name="navigate-outline" size={15} color={colors.primary} />
                      <Text style={[styles.mapBtnText, { color: colors.primary }]}>
                        Petunjuk Arah
                      </Text>
                    </Pressable>
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: Spacing.three,
    gap: Spacing.three,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  stateCard: {
    padding: Spacing.four,
    borderRadius: Radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    gap: Spacing.two,
  },
  stateTitle: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  stateDesc: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  primaryBtn: {
    marginTop: Spacing.one,
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: Radius.pill,
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  ticketCard: {
    padding: Spacing.three,
    borderRadius: Radius.xl,
    borderWidth: 1,
    alignItems: 'center',
    gap: Spacing.two,
  },
  ticketHeader: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  ticketBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  deliverySummaryBox: {
    width: '100%',
    padding: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: 8,
  },
  conditionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  trackBtn: {
    minHeight: 44,
    borderRadius: Radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 2,
  },
  trackBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  paidText: {
    fontSize: 15,
    fontWeight: '800',
  },
  storeName: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  boxTitle: {
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  qrWrapper: {
    padding: Spacing.three,
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.lg,
    borderWidth: 1,
    marginTop: Spacing.one,
  },
  tokenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: Spacing.one,
  },
  tokenText: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  copyBtn: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: Radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  copyText: {
    fontSize: 12,
    fontWeight: '700',
  },
  warningBox: {
    width: '100%',
    padding: 10,
    borderRadius: Radius.md,
  },
  warningText: {
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  safetyBox: {
    width: '100%',
    padding: 12,
    borderRadius: Radius.md,
    gap: 4,
  },
  safetyTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  safetyDetail: {
    fontSize: 12,
    lineHeight: 18,
  },
  footerActions: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: 2,
  },
  pickupWindowText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  mapBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  mapBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  claimBox: {
    width: '100%',
    padding: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: Spacing.two,
  },
  claimHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.two,
  },
  claimTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  claimActionBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  claimTriggerBtn: {
    width: '100%',
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  claimTriggerText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
