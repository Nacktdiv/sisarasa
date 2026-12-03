import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, useColorScheme } from 'react-native';

import { LeafletMap } from '@/components/leaflet-map';
import { OfflineBanner } from '@/components/offline-banner';
import { openSnapCheckoutUrl } from '@/components/payment-help-card';
import { Alert, AlertText } from '@/components/ui/alert';
import { Box } from '@/components/ui/box';
import { Button, ButtonSpinner, ButtonText } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Divider } from '@/components/ui/divider';
import {
  FormControl,
  FormControlHelper,
  FormControlHelperText,
  FormControlLabel,
  FormControlLabelText,
} from '@/components/ui/form-control';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { Input, InputField, InputSlot } from '@/components/ui/input';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Spinner } from '@/components/ui/spinner';
import {
  Tabs,
  TabsIndicator,
  TabsList,
  TabsTrigger,
  TabsTriggerText,
} from '@/components/ui/tabs';
import { Text } from '@/components/ui/text';
import { Textarea, TextareaInput } from '@/components/ui/textarea';
import { VStack } from '@/components/ui/vstack';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { formatRupiah, getDiscountPercent, getEdibilityMeta } from '@/lib/format';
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
    <SafeAreaView className="flex-1 bg-background">
      <HStack
        space="sm"
        className="items-center justify-between border-b border-border bg-card px-4 py-2.5">
        <Button
          accessibilityLabel="Kembali"
          onPress={() => router.back()}
          size="icon"
          variant="outline">
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </Button>
        <Heading size="sm" className="text-foreground">
          Konfirmasi Pesanan
        </Heading>
        <Box className="w-[44px]" />
      </HStack>

      <Box className="px-4 pt-3">
        <OfflineBanner onRetry={() => void loadItem()} />
      </Box>

      {loading ? (
        <VStack space="sm" className="flex-1 items-center justify-center p-6">
          <Spinner size="small" color={colors.primaryContainer} />
          <Text size="sm" className="text-muted-foreground">
            Menyiapkan ringkasan pesanan...
          </Text>
        </VStack>
      ) : loadError || !merchant || !box ? (
        <VStack space="md" className="flex-1 items-center justify-center p-6">
          <Ionicons name="alert-circle-outline" size={28} color={colors.danger} />
          <Text size="md" bold className="text-foreground text-center">
            {loadError || 'Data checkout tidak tersedia'}
          </Text>
          <Button onPress={() => void loadItem()} variant="default" size="default">
            <ButtonText size="sm">Coba Lagi</ButtonText>
          </Button>
        </VStack>
      ) : (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
            <VStack space="md">
              {box.is_order_open_now === false && (
                <Alert variant="destructive">
                  <Ionicons name="time-outline" size={18} color={colors.danger} />
                  <AlertText className="text-xs">
                    Di luar jadwal penerimaan pesanan ({box.order_schedule_label ?? 'cek jadwal mitra'}).
                  </AlertText>
                </Alert>
              )}

              {/* Fulfillment Tabs */}
              <Tabs
                value={fulfillmentType}
                onValueChange={(value: string) => setFulfillmentType(value as FulfillmentType)}
                variant="filled">
                <TabsList contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-around' }}>
                  <TabsIndicator />
                  <TabsTrigger value="pickup" className="px-4 min-h-[40px]">
                    <TabsTriggerText>Ambil Sendiri</TabsTriggerText>
                  </TabsTrigger>
                  <TabsTrigger value="delivery" className="px-4 min-h-[40px]">
                    <TabsTriggerText>Pesan Antar</TabsTriggerText>
                  </TabsTrigger>
                </TabsList>
              </Tabs>

              {/* Outlet Card */}
              <Card>
                <VStack space="xs">
                  <HStack space="xs" className="items-center">
                    <Ionicons
                      name={fulfillmentType === 'delivery' ? 'bicycle-outline' : 'storefront-outline'}
                      size={16}
                      color={colors.primary}
                    />
                    <Text size="xs" bold className="text-primary dark:text-primary-strong">
                      {fulfillmentType === 'delivery' ? 'Outlet Asal' : 'Self-Pickup Outlet'}
                    </Text>
                  </HStack>
                  <Heading size="md" className="text-foreground">
                    {merchant.store_name}
                  </Heading>
                  {merchant.address && (
                    <Text size="xs" className="text-muted-foreground">
                      {merchant.address}
                    </Text>
                  )}
                  <Text size="xs" className="text-muted-foreground pt-1">
                    Jadwal: {box.order_schedule_label ?? 'Setiap Hari'}
                  </Text>
                </VStack>
              </Card>

              {/* Delivery Details */}
              {fulfillmentType === 'delivery' && (
                <Card>
                  <VStack space="sm">
                    <HStack className="items-center justify-between">
                      <Heading size="sm" className="text-foreground">
                        Lokasi Pengantaran
                      </Heading>
                      <Button
                        disabled={locatingGps}
                        onPress={() => void handleUseCurrentLocation()}
                        size="sm"
                        variant="outline">
                        <Ionicons name="locate-outline" size={14} color={colors.primary} />
                        <ButtonText size="sm" className="text-primary dark:text-primary-strong">
                          {locatingGps ? 'Mencari...' : 'GPS Saya'}
                        </ButtonText>
                      </Button>
                    </HStack>

                    <LeafletMap
                      height={200}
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
                      <Alert variant="destructive" className="py-2 px-3">
                        <AlertText className="text-xs">{quoteError}</AlertText>
                      </Alert>
                    ) : (
                      <Alert variant="success" className="py-2 px-3">
                        <Ionicons
                          name="navigate-outline"
                          size={14}
                          color={colors.onSecondaryMuted}
                        />
                        <AlertText className="text-xs">
                          {deliveryDistanceKm !== null
                            ? `Jarak ${deliveryDistanceKm.toFixed(1)} km · Ongkir ${formatRupiah(deliveryFee)}`
                            : 'Menghitung estimasi ongkir...'}
                        </AlertText>
                      </Alert>
                    )}

                    <FormControl isRequired>
                      <FormControlLabel>
                        <FormControlLabelText>Alamat Lengkap</FormControlLabelText>
                      </FormControlLabel>
                      <Textarea size="md">
                        <TextareaInput
                          value={deliveryAddress}
                          onChangeText={setDeliveryAddress}
                          numberOfLines={3}
                          placeholder="Jalan, nomor rumah, dan patokan..."
                          placeholderTextColor={colors.muted}
                        />
                      </Textarea>
                    </FormControl>

                    <FormControl>
                      <FormControlLabel>
                        <FormControlLabelText>Catatan Kurir (Opsional)</FormControlLabelText>
                      </FormControlLabel>
                      <Input>
                        <InputField
                          value={deliveryNotes}
                          onChangeText={setDeliveryNotes}
                          placeholder="Mis. titip di pos satpam"
                          placeholderTextColor={colors.muted}
                        />
                      </Input>
                    </FormControl>
                  </VStack>
                </Card>
              )}

              {/* Item Summary */}
              <Card>
                <VStack space="sm">
                  <Heading size="sm" className="text-foreground">
                    Ringkasan Item
                  </Heading>
                  <HStack space="sm" className="items-start justify-between">
                    <VStack space="xs" className="flex-1">
                      <Text size="sm" bold className="text-foreground">
                        1x {box.title}
                      </Text>
                      <Text size="xs" className="text-muted-foreground">
                        {getEdibilityMeta(box.edibility_status, box.quality_score, colors).label} ·
                        Sisa {box.stock_available} · Hemat{' '}
                        {getDiscountPercent(box.original_price, box.discount_price)}%
                      </Text>
                    </VStack>
                    <VStack className="items-end">
                      <Text size="md" bold className="text-primary dark:text-primary-strong">
                        {formatRupiah(box.discount_price)}
                      </Text>
                      <Text size="xs" strikeThrough className="text-muted-foreground">
                        {formatRupiah(box.original_price)}
                      </Text>
                    </VStack>
                  </HStack>

                  {box.edibility_status === 'inedible_compost_feed' && (
                    <Alert variant="warning" className="py-2 px-3">
                      <Ionicons name="leaf-outline" size={14} color={colors.accent} />
                      <AlertText className="text-xs">
                        Khusus pakan ternak / kompos — tidak layak konsumsi manusia.
                      </AlertText>
                    </Alert>
                  )}

                  <Divider />

                  <FormControl>
                    <FormControlLabel>
                      <FormControlLabelText>Kode Kupon Promo (Opsional)</FormControlLabelText>
                    </FormControlLabel>
                    <Input>
                      <InputField
                        value={couponCode}
                        onChangeText={setCouponCode}
                        autoCapitalize="characters"
                        placeholder="Contoh: HEMAT5K"
                        placeholderTextColor={colors.muted}
                      />
                      {couponCode.length > 0 && (
                        <InputSlot
                          onPress={() => setCouponCode('')}
                          accessibilityRole="button"
                          accessibilityLabel="Hapus kode kupon"
                          className="min-h-[44px] min-w-[44px]">
                          <Ionicons name="close-circle" size={18} color={colors.muted} />
                        </InputSlot>
                      )}
                    </Input>
                    <FormControlHelper>
                      <FormControlHelperText>
                        Potongan kupon &amp; stok (kunci 15 menit) diproses saat pembayaran.
                      </FormControlHelperText>
                    </FormControlHelper>
                  </FormControl>
                </VStack>
              </Card>

              {submitError && (
                <Alert variant="destructive">
                  <Ionicons name="alert-circle" size={18} color={colors.danger} />
                  <AlertText className="text-xs">{submitError}</AlertText>
                </Alert>
              )}
            </VStack>
          </ScrollView>

          {/* Bottom Bar */}
          <HStack
            space="md"
            className="items-center justify-between border-t border-border bg-card px-4 py-3">
            <VStack>
              <Text size="xs" className="text-muted-foreground">
                {fulfillmentType === 'delivery'
                  ? `Total (+ Ongkir ${formatRupiah(deliveryFee)})`
                  : couponCode.trim()
                    ? 'Sebelum Kupon'
                    : 'Total Bayar'}
              </Text>
              <Text size="lg" bold className="text-primary dark:text-primary-strong">
                {formatRupiah(
                  box.discount_price + (fulfillmentType === 'delivery' ? deliveryFee : 0),
                )}
              </Text>
            </VStack>

            <Button
              disabled={submitting || box.stock_available <= 0 || box.is_order_open_now === false}
              onPress={() => void handleCheckout()}
              size="lg"
              variant="default">
              {submitting && <ButtonSpinner color={colors.onPrimary} />}
              <ButtonText>
                {box.stock_available <= 0
                  ? 'Stok Habis'
                  : box.is_order_open_now === false
                    ? 'Tutup Jadwal'
                    : !user
                      ? 'Masuk untuk Pesan'
                      : 'Bayar & Pesan'}
              </ButtonText>
            </Button>
          </HStack>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}
