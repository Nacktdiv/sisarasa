import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Platform, RefreshControl, Share, useColorScheme } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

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
  formatDateTimeId,
  formatRupiah,
  getClaimStatusMeta,
  getFoodConditionMeta,
  getOrderLifecycleMeta,
  resolveOrderLifecycleStatus,
} from '@/lib/format';
import { extractApiErrorMessage, fetchOrderDetail } from '@/services/api';
import type { Order } from '@/types/sisarasa';

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const orderId = Number(id);
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!Number.isFinite(orderId) || orderId <= 0) {
      setErrorMessage('ID pesanan tidak valid.');
      setLoading(false);
      return;
    }

    setErrorMessage(null);
    try {
      const response = await fetchOrderDetail(orderId);
      setOrder(response.data);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Gagal memuat detail pesanan.'));
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useFocusEffect(
    useCallback(() => {
      void loadDetail();
    }, [loadDetail]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadDetail();
    setRefreshing(false);
  }, [loadDetail]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/orders');
    }
  };

  const handleCopyOrShareToken = async (token: string) => {
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(token);
      } else {
        await Share.share({
          message: `Kode Pengambilan SisaRasa: ${token}`,
        });
      }
      setCopiedToken(true);
      setTimeout(() => setCopiedToken(false), 2000);
    } catch {
      // User dismissed share sheet.
    }
  };

  const handleOpenDirections = (lat: number, lng: number) => {
    const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
    Linking.openURL(url).catch(() => {});
  };

  const lifecycle = order ? resolveOrderLifecycleStatus(order) : null;
  const statusMeta = lifecycle ? getOrderLifecycleMeta(lifecycle, colors) : null;
  const isDelivery = order?.fulfillment_type === 'delivery';
  const conditionMeta =
    order && isDelivery ? getFoodConditionMeta(order.food_condition_status, colors) : null;
  const merchant = order?.box?.merchant;
  const isUnpaid = order?.payment_status === 'unpaid';
  const showQr =
    Boolean(order) &&
    !isDelivery &&
    order?.payment_status === 'paid' &&
    order?.order_status === 'paid';

  return (
    <SafeAreaView className="flex-1 bg-background">
      <HStack className="items-center justify-between bg-background px-5 py-2.5">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={handleBack}
          className="h-10 w-10 items-center justify-center rounded-full bg-muted active:opacity-75">
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </Pressable>
        <Heading size="sm" className="text-foreground">
          Detail Pesanan
        </Heading>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Segarkan detail pesanan"
          onPress={() => void onRefresh()}
          className="h-10 w-10 items-center justify-center rounded-full bg-muted active:opacity-75">
          <Ionicons name="refresh" size={18} color={colors.text} />
        </Pressable>
      </HStack>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 20 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primaryContainer}
          />
        }>
        <VStack className="gap-6">
          <OfflineBanner onRetry={() => void loadDetail()} />

          {loading && !order ? (
            <VStack className="items-center gap-3 py-12">
              <Spinner size="small" color={colors.primaryContainer} />
              <Text size="xs" className="text-muted-foreground">
                Memuat detail pesanan...
              </Text>
            </VStack>
          ) : errorMessage || !order || !statusMeta ? (
            <VStack className="items-center gap-3 py-10">
              <Box className="h-14 w-14 items-center justify-center rounded-full bg-destructive-muted">
                <Ionicons name="alert-circle-outline" size={24} color={colors.danger} />
              </Box>
              <VStack className="items-center gap-1">
                <Text size="md" bold className="text-foreground">
                  Gagal Memuat Detail
                </Text>
                <Text size="xs" className="px-4 text-center text-muted-foreground">
                  {errorMessage ?? 'Data pesanan tidak ditemukan.'}
                </Text>
              </VStack>
              <Button
                onPress={() => void loadDetail()}
                variant="default"
                size="sm"
                className="rounded-full px-6">
                <ButtonText size="sm">Coba Lagi</ButtonText>
              </Button>
            </VStack>
          ) : (
            <>
              {/* Unboxed Header + Tonal Summary */}
              <VStack className="gap-3.5">
                <VStack className="gap-1.5">
                  <HStack className="items-center justify-between gap-3">
                    <Badge
                      className="rounded-full px-3 py-1"
                      style={{ backgroundColor: statusMeta.backgroundColor }}>
                      <BadgeText className="text-xs" style={{ color: statusMeta.textColor }}>
                        {statusMeta.label}
                      </BadgeText>
                    </Badge>
                    <Text size="xs" className="text-muted-foreground">
                      {isDelivery ? 'Pesan Antar' : 'Ambil Sendiri'}
                    </Text>
                  </HStack>

                  <Heading size="xl" className="text-foreground">
                    {order.box?.title ?? 'Surprise Box'}
                  </Heading>
                  <Text size="sm" className="text-muted-foreground">
                    {merchant?.store_name ?? 'Mitra SisaRasa'}
                  </Text>
                </VStack>

                <VStack className="gap-2 rounded-2xl bg-muted px-4 py-3.5">
                    <HStack className="items-center justify-between">
                      <Text size="xs" className="text-muted-foreground">
                        Kode Pesanan
                      </Text>
                      <Text size="xs" bold className="text-foreground">
                        {order.qr_token}
                      </Text>
                    </HStack>

                    {order.created_at && (
                      <HStack className="items-center justify-between">
                        <Text size="xs" className="text-muted-foreground">
                          Waktu Pesan
                        </Text>
                        <Text size="xs" className="text-foreground">
                          {formatDateTimeId(order.created_at)}
                        </Text>
                      </HStack>
                    )}

                    {order.picked_up_at && (
                      <HStack className="items-center justify-between">
                        <Text size="xs" className="text-muted-foreground">
                          Waktu Selesai
                        </Text>
                        <Text size="xs" className="text-foreground">
                          {formatDateTimeId(order.picked_up_at)}
                        </Text>
                      </HStack>
                    )}

                    {isDelivery && order.delivery_fee > 0 && (
                      <HStack className="items-center justify-between">
                        <Text size="xs" className="text-muted-foreground">
                          Ongkos Kirim
                        </Text>
                        <Text size="xs" className="text-foreground">
                          {formatRupiah(order.delivery_fee)}
                        </Text>
                      </HStack>
                    )}

                    <HStack className="items-center justify-between pt-1">
                      <Text size="sm" bold className="text-foreground">
                        Total Pembayaran
                      </Text>
                      <Text size="lg" bold className="text-primary dark:text-primary-strong">
                        {formatRupiah(order.total_paid)}
                      </Text>
                    </HStack>
                </VStack>
              </VStack>

              {/* Bantuan Pembayaran bila Belum Dibayar */}
              {isUnpaid && (
                <PaymentHelpCard
                  orderId={order.id}
                  lockedUntil={order.locked_until}
                  sandboxEnabled={Boolean(order.sandbox_payment_enabled)}
                  onUpdated={(updatedOrder) => setOrder(updatedOrder)}
                />
              )}

              {/* Tiket QR & PIN untuk Self-Pickup yang Sedang Berlangsung */}
              {showQr && (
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
                    <VStack className="gap-0.5">
                      <Heading size="sm" className="text-foreground">
                        Tiket Pengambilan Kasir
                      </Heading>
                      <Text size="xs" className="text-muted-foreground">
                        Tunjukkan QR Code atau sebutkan Kode PIN kepada kasir outlet.
                      </Text>
                    </VStack>

                    <Box className="items-center rounded-2xl border border-border/70 bg-white p-4">
                      <QRCode value={order.qr_token} size={172} />
                    </Box>

                    <HStack className="items-center justify-between gap-3 rounded-2xl bg-muted p-4">
                      <VStack className="flex-1 gap-0.5">
                        <Text size="xs" className="text-muted-foreground">
                          Kode PIN
                        </Text>
                        <Text size="md" bold className="text-foreground">
                          {order.qr_token}
                        </Text>
                      </VStack>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => void handleCopyOrShareToken(order.qr_token)}
                        className="min-h-[36px] items-center justify-center rounded-full bg-card px-4 active:opacity-75">
                        <Text size="xs" bold className="text-primary dark:text-primary-strong">
                          {copiedToken ? 'Tersalin' : 'Salin'}
                        </Text>
                      </Pressable>
                    </HStack>
                  </VStack>
                </Box>
              )}

              {/* Status & Peta Pengantaran bila Delivery */}
              {isDelivery && (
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
                    <Heading size="sm" className="text-foreground">
                      Informasi Pengantaran
                    </Heading>

                    {order.delivery_address && (
                      <VStack className="gap-0.5">
                        <Text size="xs" className="text-muted-foreground">
                          Alamat Tujuan
                        </Text>
                        <Text size="sm" className="text-foreground">
                          {order.delivery_address}
                        </Text>
                      </VStack>
                    )}

                    {order.driver?.name && (
                      <VStack className="gap-0.5">
                        <Text size="xs" className="text-muted-foreground">
                          Kurir
                        </Text>
                        <Text size="sm" className="text-foreground">
                          {order.driver.name}
                          {order.driver.phone ? ` · ${order.driver.phone}` : ''}
                        </Text>
                      </VStack>
                    )}

                    {conditionMeta && (
                      <VStack className="gap-0.5">
                        <Text size="xs" className="text-muted-foreground">
                          Kondisi Paket
                        </Text>
                        <Text size="xs" bold style={{ color: conditionMeta.textColor }}>
                          {conditionMeta.label}
                        </Text>
                        {order.food_condition_note && (
                          <Text size="xs" className="text-muted-foreground">
                            {order.food_condition_note}
                          </Text>
                        )}
                      </VStack>
                    )}

                    {order.payment_status === 'paid' && (
                      <Button
                        onPress={() =>
                          router.push({
                            pathname: '/orders/[id]/tracking',
                            params: { id: String(order.id) },
                          })
                        }
                        variant="default"
                        className="h-11 rounded-full">
                        <ButtonText size="sm">Pantau Live di Peta</ButtonText>
                      </Button>
                    )}
                  </VStack>
                </Box>
              )}

              {/* Verifikasi Foto & Ulasan */}
              {(order.quality_claim || lifecycle === 'diterima') && (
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
                    {order.quality_claim ? (
                      (() => {
                        const claimMeta = getClaimStatusMeta(
                          order.quality_claim.claim_status,
                          colors,
                        );
                        const summary =
                          typeof order.quality_claim.ai_verdict_json?.summary === 'string'
                            ? order.quality_claim.ai_verdict_json.summary
                            : null;
                        return (
                          <>
                            <HStack className="items-center justify-between gap-2">
                              <Heading size="sm" className="text-foreground">
                                Ulasan &amp; Verifikasi
                              </Heading>
                              <Text size="xs" bold style={{ color: claimMeta.textColor }}>
                                {claimMeta.label}
                              </Text>
                            </HStack>
                            {order.quality_claim.rating && (
                              <Text size="sm" bold className="text-foreground">
                                Rating Anda: ★ {order.quality_claim.rating}/5
                              </Text>
                            )}
                            <Text size="xs" className="text-muted-foreground">
                              {summary ?? 'Bukti foto telah dikirim dan tercatat pada pesanan ini.'}
                            </Text>
                            <Button
                              onPress={() =>
                                router.push({
                                  pathname: '/orders/[id]/claim',
                                  params: { id: String(order.id) },
                                })
                              }
                              size="sm"
                              variant="outline"
                              className="rounded-full">
                              <ButtonText
                                size="sm"
                                className="text-primary dark:text-primary-strong">
                                Lihat Detail Verifikasi
                              </ButtonText>
                            </Button>
                          </>
                        );
                      })()
                    ) : (
                      <>
                        <VStack className="gap-0.5">
                          <Heading size="sm" className="text-foreground">
                            Pesanan Telah Diterima
                          </Heading>
                          <Text size="xs" className="text-muted-foreground">
                            Berikan rating untuk outlet atau ajukan verifikasi kualitas bila ada kendala.
                          </Text>
                        </VStack>
                        <Button
                          onPress={() =>
                            router.push({
                              pathname: '/orders/[id]/claim',
                              params: { id: String(order.id) },
                            })
                          }
                          size="sm"
                          variant="default"
                          className="h-11 rounded-full">
                          <ButtonText size="sm">Beri Rating &amp; Verifikasi Foto</ButtonText>
                        </Button>
                      </>
                    )}
                  </VStack>
                </Box>
              )}

              {/* Informasi Kesegaran & Outlet */}
              {(merchant ||
                order.box?.produced_at ||
                order.box?.storage_condition_label ||
                order.box?.packed_at ||
                order.box?.best_before) && (
                <VStack className="gap-3 rounded-2xl bg-muted px-4 py-4">
                    <Heading size="sm" className="text-foreground">
                      Info Produk &amp; Outlet
                    </Heading>

                    {(order.box?.produced_at ||
                      order.box?.storage_condition_label ||
                      order.box?.packed_at ||
                      order.box?.best_before) && (
                      <VStack className="gap-1">
                        <Text size="xs" className="text-muted-foreground">
                          {order.box?.produced_at
                            ? `Dibuat: ${formatDateTimeId(order.box.produced_at)}`
                            : order.box?.packed_at
                              ? `Dikemas: ${formatDateTimeId(order.box.packed_at)}`
                              : ''}
                          {order.box?.storage_condition_label
                            ? ` · Simpan: ${order.box.storage_condition_label}`
                            : ''}
                          {order.box?.best_before
                            ? ` · Baik sebelum: ${formatDateTimeId(order.box.best_before)}`
                            : ''}
                        </Text>
                      </VStack>
                    )}

                    {merchant && (
                      <>
                        <Divider />
                        <HStack className="items-center justify-between gap-3">
                          <VStack className="flex-1 gap-0.5">
                            <Text size="sm" bold className="text-foreground" numberOfLines={1}>
                              {merchant.store_name}
                            </Text>
                            {merchant.address && (
                              <Text size="xs" className="text-muted-foreground" numberOfLines={2}>
                                {merchant.address}
                              </Text>
                            )}
                          </VStack>
                          <Pressable
                            accessibilityRole="button"
                            onPress={() =>
                              handleOpenDirections(merchant.latitude, merchant.longitude)
                            }
                            className="min-h-[36px] items-center justify-center rounded-full bg-card px-4 active:opacity-75">
                            <Text size="xs" bold className="text-primary dark:text-primary-strong">
                              Rute Peta
                            </Text>
                          </Pressable>
                        </HStack>
                      </>
                    )}
                </VStack>
              )}
            </>
          )}
        </VStack>
      </ScrollView>
    </SafeAreaView>
  );
}
