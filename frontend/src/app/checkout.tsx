import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OfflineBanner } from '@/components/offline-banner';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { formatPickupWindow, formatRupiah, getDiscountPercent, getEdibilityMeta } from '@/lib/format';
import { createOrder, extractApiErrorMessage, fetchMerchantDetail } from '@/services/api';
import type { Merchant, SurpriseBox } from '@/types/sisarasa';

export default function CheckoutScreen() {
  const { boxId, merchantId } = useLocalSearchParams<{ boxId: string; merchantId: string }>();
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const { user, refreshUser } = useAuth();

  const parsedBoxId = Number(boxId);
  const parsedMerchantId = Number(merchantId);

  const [merchant, setMerchant] = useState<Merchant | null>(null);
  const [box, setBox] = useState<SurpriseBox | null>(null);
  const [couponCode, setCouponCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const loadItem = useCallback(async () => {
    if (!Number.isFinite(parsedBoxId) || !Number.isFinite(parsedMerchantId)) {
      setLoadError('Parameter checkout tidak valid.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError(null);
    try {
      const response = await fetchMerchantDetail(parsedMerchantId);
      const targetBox = response.data.boxes.find((item) => item.id === parsedBoxId) ?? null;
      if (!targetBox) {
        setLoadError('Surprise Box tidak ditemukan atau sudah dinonaktifkan.');
      } else {
        setMerchant(response.data.merchant);
        setBox(targetBox);
      }
    } catch (error) {
      setLoadError(extractApiErrorMessage(error, 'Gagal memuat ringkasan pesanan.'));
    } finally {
      setLoading(false);
    }
  }, [parsedBoxId, parsedMerchantId]);

  useFocusEffect(
    useCallback(() => {
      void loadItem();
    }, [loadItem]),
  );

  const handleCheckout = async () => {
    if (!box || submitting) {
      return;
    }
    if (!user) {
      router.push('/login');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const response = await createOrder(box.id, couponCode);
      const payment = response.data.payment;

      if (payment.mode === 'snap' && payment.redirect_url) {
        try {
          if (Platform.OS === 'web') {
            await WebBrowser.openBrowserAsync(payment.redirect_url);
          } else {
            const returnUrl = Linking.createURL('payment/callback');
            await WebBrowser.openAuthSessionAsync(payment.redirect_url, returnUrl);
          }
        } catch {
          // Order is already reserved; continue to ticket view if browser fails or closes early.
        }
      }

      await refreshUser();
      router.replace('/(tabs)/orders');
    } catch (error) {
      setSubmitError(
        extractApiErrorMessage(error, 'Gagal membuat pesanan. Periksa stok atau kupon Anda.'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.topBar, { borderBottomColor: colors.border }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => router.back()}
          style={[
            styles.backBtn,
            { backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}>
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </Pressable>
        <Text style={[styles.topTitle, { color: colors.text }]}>Konfirmasi Pesanan</Text>
        <View style={styles.backPlaceholder} />
      </View>

      <View style={styles.bannerWrap}>
        <OfflineBanner onRetry={() => void loadItem()} />
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="small" color={colors.primaryContainer} />
          <Text style={[styles.stateText, { color: colors.textSecondary }]}>
            Menyiapkan ringkasan pesanan...
          </Text>
        </View>
      ) : loadError || !merchant || !box ? (
        <View style={styles.centerState}>
          <Ionicons name="alert-circle-outline" size={28} color={colors.danger} />
          <Text style={[styles.stateTitle, { color: colors.text }]}>
            {loadError || 'Data checkout tidak tersedia'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void loadItem()}
            style={[styles.primaryBtn, { backgroundColor: colors.primaryContainer }]}>
            <Text style={[styles.primaryBtnText, { color: colors.onPrimary }]}>Coba Lagi</Text>
          </Pressable>
        </View>
      ) : (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            {/* Pickup Location */}
            <View
              style={[
                styles.card,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              ]}>
              <View style={styles.cardHeaderRow}>
                <Ionicons name="storefront-outline" size={18} color={colors.primary} />
                <Text style={[styles.cardLabel, { color: colors.primary }]}>
                  Self-Pickup di Outlet
                </Text>
              </View>
              <Text style={[styles.storeName, { color: colors.text }]}>{merchant.store_name}</Text>
              {merchant.address && (
                <Text style={[styles.addressText, { color: colors.textSecondary }]}>
                  {merchant.address}
                </Text>
              )}
              <View style={[styles.timePill, { backgroundColor: colors.backgroundContainer }]}>
                <Ionicons name="time-outline" size={15} color={colors.textSecondary} />
                <Text style={[styles.timeText, { color: colors.text }]}>
                  Jadwal Ambil: {formatPickupWindow(merchant.pickup_start_time, merchant.pickup_end_time)}
                </Text>
              </View>
            </View>

            {/* Box Item Summary */}
            <View
              style={[
                styles.card,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              ]}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Ringkasan Item</Text>
              <View style={styles.itemRow}>
                <View style={styles.itemInfo}>
                  <Text style={[styles.itemTitle, { color: colors.text }]}>1x {box.title}</Text>
                  <Text style={[styles.itemMeta, { color: colors.textSecondary }]}>
                    {getEdibilityMeta(box.edibility_status, box.quality_score, colors).label} · Tersisa{' '}
                    {box.stock_available} · Hemat{' '}
                    {getDiscountPercent(box.original_price, box.discount_price)}%
                  </Text>
                </View>
                <View style={styles.itemPrices}>
                  <Text style={[styles.itemPrice, { color: colors.primary }]}>
                    {formatRupiah(box.discount_price)}
                  </Text>
                  <Text style={[styles.itemOriginal, { color: colors.muted }]}>
                    {formatRupiah(box.original_price)}
                  </Text>
                </View>
              </View>
              {box.edibility_status === 'inedible_compost_feed' && (
                <View
                  style={[
                    styles.timePill,
                    { backgroundColor: colors.accentMuted, marginTop: 6 },
                  ]}>
                  <Ionicons name="leaf-outline" size={15} color={colors.accent} />
                  <Text style={[styles.timeText, { color: colors.accent, flex: 1 }]}>
                    Paket ini tidak layak konsumsi manusia dan ditujukan untuk pakan ternak atau kompos.
                  </Text>
                </View>
              )}
            </View>

            {/* Coupon Code Input */}
            <View
              style={[
                styles.card,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              ]}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Kode Kupon Promo (Opsional)
              </Text>
              <View
                style={[
                  styles.couponInputWrap,
                  { backgroundColor: colors.backgroundContainer, borderColor: colors.border },
                ]}>
                <TextInput
                  value={couponCode}
                  onChangeText={setCouponCode}
                  autoCapitalize="characters"
                  placeholder="Contoh: HEMAT5K"
                  placeholderTextColor={colors.muted}
                  style={[styles.couponInput, { color: colors.text }]}
                />
                {couponCode.length > 0 && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Hapus kode kupon"
                    onPress={() => setCouponCode('')}
                    style={styles.clearBtn}>
                    <Ionicons name="close-circle" size={18} color={colors.muted} />
                  </Pressable>
                )}
              </View>
              <Text style={[styles.helperText, { color: colors.muted }]}>
                Validasi dan potongan kupon dihitung otomatis saat konfirmasi pesanan.
              </Text>
            </View>

            {/* Payment Method Info */}
            <View
              style={[
                styles.card,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              ]}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Metode Pembayaran</Text>
              <View style={[styles.paymentRow, { backgroundColor: colors.backgroundContainer }]}>
                <Ionicons name="card-outline" size={20} color={colors.secondary} />
                <View style={styles.paymentInfo}>
                  <Text style={[styles.paymentTitle, { color: colors.text }]}>
                    Midtrans Snap / Sandbox Dev
                  </Text>
                  <Text style={[styles.paymentSub, { color: colors.textSecondary }]}>
                    Stok dikunci selama 15 menit setelah reservasi dibuat.
                  </Text>
                </View>
              </View>
            </View>

            {submitError && (
              <View style={[styles.errorBox, { backgroundColor: colors.dangerMuted }]}>
                <Ionicons name="alert-circle" size={18} color={colors.danger} />
                <Text style={[styles.errorText, { color: colors.danger }]}>{submitError}</Text>
              </View>
            )}
          </ScrollView>

          {/* Bottom Sticky Bar */}
          <View
            style={[
              styles.bottomBar,
              { backgroundColor: colors.backgroundElement, borderTopColor: colors.border },
            ]}>
            <View>
              <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>
                {couponCode.trim() ? 'Harga Sebelum Kupon' : 'Total Bayar'}
              </Text>
              <Text style={[styles.totalValue, { color: colors.primary }]}>
                {formatRupiah(box.discount_price)}
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              disabled={submitting || box.stock_available <= 0}
              onPress={() => void handleCheckout()}
              style={[
                styles.payBtn,
                {
                  backgroundColor:
                    box.stock_available <= 0 ? colors.backgroundContainer : colors.primaryContainer,
                },
              ]}>
              {submitting ? (
                <ActivityIndicator size="small" color={colors.onPrimary} />
              ) : (
                <Text
                  style={[
                    styles.payBtnText,
                    { color: box.stock_available <= 0 ? colors.muted : colors.onPrimary },
                  ]}>
                  {box.stock_available <= 0
                    ? 'Stok Habis'
                    : !user
                      ? 'Masuk untuk Memesan'
                      : 'Bayar & Pesan'}
                </Text>
              )}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backPlaceholder: {
    width: 44,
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
  stateTitle: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  stateText: {
    fontSize: 13,
    textAlign: 'center',
  },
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
    gap: 8,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  storeName: {
    fontSize: 17,
    fontWeight: '800',
  },
  addressText: {
    fontSize: 13,
    lineHeight: 18,
  },
  timePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 10,
    borderRadius: Radius.md,
    marginTop: 2,
  },
  timeText: {
    fontSize: 13,
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.two,
  },
  itemInfo: {
    flex: 1,
    gap: 2,
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  itemMeta: {
    fontSize: 12,
  },
  itemPrices: {
    alignItems: 'flex-end',
  },
  itemPrice: {
    fontSize: 16,
    fontWeight: '800',
  },
  itemOriginal: {
    fontSize: 12,
    textDecorationLine: 'line-through',
  },
  couponInputWrap: {
    minHeight: 46,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  couponInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    paddingVertical: 10,
  },
  clearBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -10,
  },
  helperText: {
    fontSize: 12,
  },
  paymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: Radius.md,
  },
  paymentInfo: {
    flex: 1,
    gap: 2,
  },
  paymentTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  paymentSub: {
    fontSize: 12,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: Radius.md,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: 12,
    borderTopWidth: 1,
    gap: Spacing.two,
  },
  totalLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  totalValue: {
    fontSize: 19,
    fontWeight: '800',
  },
  payBtn: {
    minHeight: 48,
    paddingHorizontal: 22,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
