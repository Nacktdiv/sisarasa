import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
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

import { LeafletMap } from '@/components/leaflet-map';
import { OfflineBanner } from '@/components/offline-banner';
import { openSnapCheckoutUrl } from '@/components/payment-help-card';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { formatPickupWindow, formatRupiah, getDiscountPercent, getEdibilityMeta } from '@/lib/format';
import {
  assistOrderPayment,
  createOrder,
  extractApiErrorMessage,
  fetchDeliveryQuote,
  fetchMerchantDetail,
} from '@/services/api';
import type { FulfillmentType, Merchant, SurpriseBox } from '@/types/sisarasa';

export default function CheckoutScreen() {
  const { boxId, merchantId, mode } = useLocalSearchParams<{
    boxId: string;
    merchantId: string;
    mode?: string;
  }>();
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const { user, refreshUser } = useAuth();

  const parsedBoxId = Number(boxId);
  const parsedMerchantId = Number(merchantId);

  const [merchant, setMerchant] = useState<Merchant | null>(null);
  const [box, setBox] = useState<SurpriseBox | null>(null);
  const [fulfillmentType, setFulfillmentType] = useState<FulfillmentType>(
    mode === 'delivery' ? 'delivery' : 'pickup',
  );
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [deliveryCoords, setDeliveryCoords] = useState<{ lat: number; lng: number }>({
    lat: -7.821,
    lng: 112.014,
  });
  const [deliveryFee, setDeliveryFee] = useState<number>(0);
  const [deliveryDistanceKm, setDeliveryDistanceKm] = useState<number | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);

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
        setDeliveryCoords({
          lat: Number((response.data.merchant.latitude - 0.004).toFixed(6)),
          lng: Number((response.data.merchant.longitude + 0.004).toFixed(6)),
        });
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

  useEffect(() => {
    if (fulfillmentType !== 'delivery' || !box) {
      setDeliveryFee(0);
      setDeliveryDistanceKm(null);
      setQuoteError(null);
      return;
    }

    let cancelled = false;
    void fetchDeliveryQuote(box.id, deliveryCoords.lat, deliveryCoords.lng)
      .then((res) => {
        if (!cancelled) {
          setDeliveryFee(res.data.delivery_fee);
          setDeliveryDistanceKm(res.data.distance_km);
          setQuoteError(null);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setDeliveryFee(0);
          setDeliveryDistanceKm(null);
          setQuoteError(extractApiErrorMessage(error, 'Lokasi di luar jangkauan pengantaran.'));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [fulfillmentType, box, deliveryCoords.lat, deliveryCoords.lng]);

  const handleUseCurrentLocation = async () => {
    setLocatingGps(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setQuoteError('Izin lokasi belum diberikan.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setDeliveryCoords({
        lat: Number(pos.coords.latitude.toFixed(6)),
        lng: Number(pos.coords.longitude.toFixed(6)),
      });
    } catch {
      setQuoteError('Gagal membaca lokasi GPS perangkat.');
    } finally {
      setLocatingGps(false);
    }
  };

  const handleCheckout = async () => {
    if (!box || submitting) {
      return;
    }
    if (!user) {
      router.push('/login');
      return;
    }

    if (fulfillmentType === 'delivery') {
      if (deliveryAddress.trim() === '') {
        setSubmitError('Masukkan alamat lengkap pengantaran terlebih dahulu.');
        return;
      }
      if (quoteError) {
        setSubmitError(quoteError);
        return;
      }
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const response = await createOrder(box.id, {
        couponCode,
        fulfillmentType,
        deliveryAddress: fulfillmentType === 'delivery' ? deliveryAddress : undefined,
        deliveryLatitude: fulfillmentType === 'delivery' ? deliveryCoords.lat : undefined,
        deliveryLongitude: fulfillmentType === 'delivery' ? deliveryCoords.lng : undefined,
        deliveryNotes: fulfillmentType === 'delivery' ? deliveryNotes : undefined,
      });
      const payment = response.data.payment;

      if (payment.mode === 'snap' && payment.redirect_url) {
        await openSnapCheckoutUrl(payment.redirect_url);
        try {
          await assistOrderPayment(response.data.order.id, 'sync_status');
        } catch {
          // Order view offers retry/sandbox payment help if sync fails.
        }
      }

      await refreshUser();
      if (fulfillmentType === 'delivery' && response.data.order?.id) {
        router.replace({
          pathname: '/orders/[id]/tracking',
          params: { id: String(response.data.order.id) },
        });
      } else {
        router.replace('/(tabs)/orders');
      }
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
            {box.is_order_open_now === false && (
              <View style={[styles.errorBox, { backgroundColor: colors.dangerMuted }]}>
                <Ionicons name="time-outline" size={18} color={colors.danger} />
                <Text style={[styles.errorText, { color: colors.danger }]}>
                  Produk ini sedang di luar jadwal penerimaan pesanan ({box.order_schedule_label ?? 'cek jadwal mitra'}).
                </Text>
              </View>
            )}

            {/* Fulfillment Mode Toggle Bar */}
            <View
              style={[
                styles.fulfillmentToggleWrap,
                { backgroundColor: colors.backgroundContainer, borderColor: colors.border },
              ]}>
              {(
                [
                  { id: 'pickup', label: 'Ambil Sendiri', icon: 'storefront-outline' },
                  { id: 'delivery', label: 'Pesan Antar', icon: 'bicycle-outline' },
                ] as const
              ).map((option) => {
                const active = fulfillmentType === option.id;
                return (
                  <Pressable
                    key={option.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => setFulfillmentType(option.id)}
                    style={[
                      styles.fulfillmentOption,
                      active && { backgroundColor: colors.backgroundElement },
                    ]}>
                    <Ionicons
                      name={option.icon}
                      size={16}
                      color={active ? colors.primary : colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.fulfillmentLabel,
                        { color: active ? colors.primary : colors.textSecondary },
                      ]}>
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Outlet Location */}
            <View
              style={[
                styles.card,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              ]}>
              <View style={styles.cardHeaderRow}>
                <Ionicons
                  name={fulfillmentType === 'delivery' ? 'bicycle-outline' : 'storefront-outline'}
                  size={18}
                  color={colors.primary}
                />
                <Text style={[styles.cardLabel, { color: colors.primary }]}>
                  {fulfillmentType === 'delivery' ? 'Outlet Asal Pengantaran' : 'Self-Pickup di Outlet'}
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
                  Jadwal: {formatPickupWindow(merchant.pickup_start_time, merchant.pickup_end_time)}
                </Text>
              </View>
            </View>

            {/* Delivery Pin & Address Card */}
            {fulfillmentType === 'delivery' && (
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                ]}>
                <View style={styles.deliveryHeaderRow}>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>
                    Lokasi &amp; Pin Pengantaran
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    disabled={locatingGps}
                    onPress={() => void handleUseCurrentLocation()}
                    style={[
                      styles.gpsChipBtn,
                      { backgroundColor: colors.backgroundContainer, borderColor: colors.border },
                    ]}>
                    <Ionicons name="locate-outline" size={14} color={colors.primary} />
                    <Text style={[styles.gpsChipText, { color: colors.primary }]}>
                      {locatingGps ? 'Mencari...' : 'GPS Saya'}
                    </Text>
                  </Pressable>
                </View>

                <Text style={[styles.helperText, { color: colors.textSecondary }]}>
                  Ketuk peta atau geser pin rumah 3D untuk menentukan titik antar:
                </Text>

                <LeafletMap
                  height={210}
                  interactivePin
                  merchant={{
                    lat: merchant.latitude,
                    lng: merchant.longitude,
                    label: merchant.store_name,
                  }}
                  buyer={{
                    lat: deliveryCoords.lat,
                    lng: deliveryCoords.lng,
                    label: 'Titik Antar Anda',
                  }}
                  onSelectLocation={(lat, lng) => setDeliveryCoords({ lat, lng })}
                />

                {quoteError ? (
                  <Text style={[styles.quoteErrorText, { color: colors.danger }]}>{quoteError}</Text>
                ) : (
                  <View style={[styles.quoteBadge, { backgroundColor: colors.secondaryMuted }]}>
                    <Ionicons name="navigate-outline" size={14} color={colors.onSecondaryMuted} />
                    <Text style={[styles.quoteText, { color: colors.onSecondaryMuted }]}>
                      {deliveryDistanceKm !== null
                        ? `Jarak ${deliveryDistanceKm.toFixed(1)} km · Ongkir ${formatRupiah(deliveryFee)}`
                        : 'Menghitung estimasi ongkir...'}
                    </Text>
                  </View>
                )}

                <TextInput
                  value={deliveryAddress}
                  onChangeText={setDeliveryAddress}
                  placeholder="Alamat lengkap (jalan, nomor rumah, patokan)"
                  placeholderTextColor={colors.muted}
                  multiline
                  style={[
                    styles.addressInput,
                    {
                      backgroundColor: colors.backgroundContainer,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                />

                <TextInput
                  value={deliveryNotes}
                  onChangeText={setDeliveryNotes}
                  placeholder="Catatan kurir (opsional, mis. titip satpam)"
                  placeholderTextColor={colors.muted}
                  style={[
                    styles.notesInput,
                    {
                      backgroundColor: colors.backgroundContainer,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                />
              </View>
            )}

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
                {fulfillmentType === 'delivery'
                  ? `Total (+ Ongkir ${formatRupiah(deliveryFee)})`
                  : couponCode.trim()
                    ? 'Harga Sebelum Kupon'
                    : 'Total Bayar'}
              </Text>
              <Text style={[styles.totalValue, { color: colors.primary }]}>
                {formatRupiah(
                  box.discount_price + (fulfillmentType === 'delivery' ? deliveryFee : 0),
                )}
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              disabled={submitting || box.stock_available <= 0 || box.is_order_open_now === false}
              onPress={() => void handleCheckout()}
              style={[
                styles.payBtn,
                {
                  backgroundColor:
                    box.stock_available <= 0 || box.is_order_open_now === false
                      ? colors.backgroundContainer
                      : colors.primaryContainer,
                },
              ]}>
              {submitting ? (
                <ActivityIndicator size="small" color={colors.onPrimary} />
              ) : (
                <Text
                  style={[
                    styles.payBtnText,
                    {
                      color:
                        box.stock_available <= 0 || box.is_order_open_now === false
                          ? colors.muted
                          : colors.onPrimary,
                    },
                  ]}>
                  {box.stock_available <= 0
                    ? 'Stok Habis'
                    : box.is_order_open_now === false
                      ? 'Di Luar Jadwal Pesan'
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
  fulfillmentToggleWrap: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  fulfillmentOption: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  fulfillmentLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  deliveryHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.two,
  },
  gpsChipBtn: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: Radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  gpsChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  quoteBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: Radius.md,
  },
  quoteText: {
    fontSize: 12,
    fontWeight: '700',
  },
  quoteErrorText: {
    fontSize: 12,
    fontWeight: '700',
  },
  addressInput: {
    minHeight: 72,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    textAlignVertical: 'top',
  },
  notesInput: {
    minHeight: 44,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13,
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
