import { Link, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Platform, RefreshControl, Share, useColorScheme } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { OfflineBanner } from '@/components/offline-banner';
import { PaymentHelpCard } from '@/components/payment-help-card';
import { Alert, AlertText } from '@/components/ui/alert';
import { Badge, BadgeText } from '@/components/ui/badge';
import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Divider } from '@/components/ui/divider';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Spinner } from '@/components/ui/spinner';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import {
  formatDateTimeId,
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
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 20 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primaryContainer}
          />
        }>
        <VStack className="gap-4">
          <VStack className="gap-1">
            <Heading size="xl" className="text-foreground">
              Pesanan &amp; Tiket
            </Heading>
          </VStack>

          <OfflineBanner onRetry={() => void loadOrders()} />

          {!authLoading && !user ? (
            <Card className="items-center p-4">
              <VStack className="items-center gap-3">
                <Text size="md" bold className="text-foreground text-center">
                  Masuk untuk melihat pesanan Anda
                </Text>
                <Text size="xs" className="text-muted-foreground text-center">
                  Riwayat pembelian dan QR Code self-pickup tersimpan di akun Food Hero.
                </Text>
                <Link href="/login" asChild>
                  <Button variant="default" size="default" >
                    <ButtonText size="sm">Masuk Akun Food Hero</ButtonText>
                  </Button>
                </Link>
              </VStack>
            </Card>
          ) : loading ? (
            <Card className="items-center p-4">
              <VStack className="items-center gap-3">
                <Spinner size="small" color={colors.primaryContainer} />
                <Text size="xs" className="text-muted-foreground">
                  Memuat daftar pesanan...
                </Text>
              </VStack>
            </Card>
          ) : errorMessage ? (
            <Card className="items-center bg-destructive-muted p-4">
              <VStack className="items-center gap-3">
                <Text size="md" bold className="text-foreground">
                  Gagal Memuat Pesanan
                </Text>
                <Text size="xs" className="text-muted-foreground text-center">
                  {errorMessage}
                </Text>
                <Button onPress={() => void loadOrders()} variant="default" size="sm">
                  <ButtonText size="sm">Coba Lagi</ButtonText>
                </Button>
              </VStack>
            </Card>
          ) : orders.length === 0 ? (
            <Card className="items-center p-4">
              <VStack className="items-center gap-3">
                <Text size="md" bold className="text-foreground">
                  Belum ada pesanan
                </Text>
                <Text size="xs" className="text-muted-foreground text-center">
                  Pilih Surprise Box di Jelajah untuk memesan paket hemat.
                </Text>
                <Link href="/(tabs)" asChild>
                  <Button variant="default" size="sm">
                    <ButtonText size="sm">Cari Surprise Box</ButtonText>
                  </Button>
                </Link>
              </VStack>
            </Card>
          ) : (
            <VStack className="gap-3">
              {orders.map((order) => {
                const isDelivery = order.fulfillment_type === 'delivery';
                const lifecycle = resolveOrderLifecycleStatus(order);
                const statusMeta = getOrderLifecycleMeta(lifecycle, colors);
                const conditionMeta = isDelivery
                  ? getFoodConditionMeta(order.food_condition_status, colors)
                  : null;
                const merchant = order.box?.merchant;
                const isUnpaid = order.payment_status === 'unpaid';
                const showQr =
                  !isDelivery && order.payment_status === 'paid' && order.order_status === 'paid';

                return (
                  <Card key={order.id} className="p-4">
                    <VStack className="gap-3">
                      {/* Header Badges + Price */}
                      <HStack className="items-center justify-between gap-3">
                        <HStack className="flex-wrap flex-1 items-center gap-3">
                          <Badge
                            className="px-2 py-1"
                            style={{ backgroundColor: statusMeta.backgroundColor }}>
                            <BadgeText
                              className="text-xs"
                              style={{ color: statusMeta.textColor }}>
                              {statusMeta.label}
                            </BadgeText>
                          </Badge>
                          <Text size="xs" className="text-muted-foreground">
                            {isDelivery ? 'Pesan Antar' : 'Self-Pickup'}
                          </Text>
                        </HStack>
                        <Text size="md" bold className="text-primary dark:text-primary-strong">
                          {formatRupiah(order.total_paid)}
                        </Text>
                      </HStack>

                      <VStack className="gap-1">
                        <Text size="xs" className="text-muted-foreground">
                          {merchant?.store_name ?? 'Mitra SisaRasa'}
                        </Text>
                        <Heading size="md" className="text-foreground">
                          {order.box?.title ?? 'Surprise Box'}
                        </Heading>
                      </VStack>

                      {/* Delivery Status & Live Tracking */}
                      {isDelivery && (
                        <>
                          <Divider />
                          <VStack className="gap-1">
                            {order.delivery_address && (
                              <Text size="xs" className="text-foreground">
                                Antar ke: {order.delivery_address}
                              </Text>
                            )}
                            {conditionMeta && (
                              <Text size="xs" className="text-muted-foreground">
                                Kondisi: {conditionMeta.label}
                              </Text>
                            )}
                            {order.food_condition_note && (
                              <Text size="xs" className="text-muted-foreground">
                                {order.food_condition_note}
                              </Text>
                            )}
                            {order.payment_status === 'paid' ? (
                              <Button
                                onPress={() =>
                                  router.push({
                                    pathname: '/orders/[id]/tracking',
                                    params: { id: String(order.id) },
                                  })
                                }
                                size="sm"
                                variant="default">
                                <ButtonText size="sm">Pantau Live di Peta</ButtonText>
                              </Button>
                            ) : (
                              <Text size="xs" bold className="text-accent-foreground">
                                Selesaikan pembayaran agar pesanan diteruskan ke kurir.
                              </Text>
                            )}
                          </VStack>
                        </>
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

                      {/* Self-Pickup QR & PIN */}
                      {showQr && (
                        <>
                          <Divider />
                          <VStack className="gap-3">
                            <VStack className="items-center gap-3 rounded-xl border border-border bg-white p-4">
                              <QRCode value={order.qr_token} size={164} />
                              <Text size="xs" className="text-muted-foreground">
                                Tunjukkan QR atau Kode PIN ke kasir outlet
                              </Text>
                            </VStack>

                            <HStack className="items-center justify-between gap-3 rounded-xl border border-border bg-muted p-4">
                              <VStack className="flex-1 gap-1">
                                <Text size="xs" className="text-muted-foreground">
                                  Kode PIN
                                </Text>
                                <Text size="md" bold className="text-foreground tracking-wide">
                                  {order.qr_token}
                                </Text>
                              </VStack>
                              <Button
                                onPress={() => void handleCopyOrShareToken(order.qr_token)}
                                size="sm"
                                variant="outline">
                                <ButtonText
                                  size="sm"
                                  className="text-primary dark:text-primary-strong">
                                  {copiedToken === order.qr_token ? 'Tersalin' : 'Salin'}
                                </ButtonText>
                              </Button>
                            </HStack>
                          </VStack>
                        </>
                      )}

                      {order.order_status === 'picked_up' && order.picked_up_at && (
                        <Alert variant="success" className="p-4">
                          <AlertText className="text-xs">
                            Diterima pada {formatDateTimeId(order.picked_up_at)} · {order.qr_token}
                          </AlertText>
                        </Alert>
                      )}

                      {(order.box?.produced_at ||
                        order.box?.storage_condition_label ||
                        order.box?.packed_at ||
                        order.box?.best_before) && (
                        <>
                          <Divider />
                          <VStack className="gap-1">
                            <Text size="xs" bold className="text-foreground">
                              Info Kesegaran Pangan
                            </Text>
                            <Text size="xs" className="text-muted-foreground">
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
                          </VStack>
                        </>
                      )}

                      {order.quality_claim &&
                        (() => {
                          const claimMeta = getClaimStatusMeta(
                            order.quality_claim.claim_status,
                            colors,
                          );
                          const aiSummary =
                            typeof order.quality_claim.ai_verdict_json?.summary === 'string'
                              ? order.quality_claim.ai_verdict_json.summary
                              : null;

                          return (
                            <>
                              <Divider />
                              <VStack className="gap-1">
                                <HStack className="items-center justify-between">
                                  <Text size="xs" bold className="text-foreground">
                                    Verifikasi Kualitas
                                  </Text>
                                  <Text
                                    size="xs"
                                    bold
                                    style={{ color: claimMeta.textColor }}>
                                    {claimMeta.label}
                                  </Text>
                                </HStack>
                                <Text size="xs" className="text-muted-foreground">
                                  {aiSummary ?? 'Bukti foto diterima dan sedang dievaluasi AI.'}
                                </Text>
                                <Button
                                  onPress={() =>
                                    router.push({
                                      pathname: '/orders/[id]/claim',
                                      params: { id: String(order.id) },
                                    })
                                  }
                                  size="sm"
                                  variant="outline">
                                  <ButtonText
                                    size="sm"
                                    className="text-primary dark:text-primary-strong">
                                    {order.quality_claim.rating
                                      ? `Ulasan ★ ${order.quality_claim.rating}/5 · Detail`
                                      : 'Lihat Detail Verifikasi'}
                                  </ButtonText>
                                </Button>
                              </VStack>
                            </>
                          );
                        })()}

                      {resolveOrderLifecycleStatus(order) === 'diterima' && !order.quality_claim && (
                        <Button
                          onPress={() =>
                            router.push({
                              pathname: '/orders/[id]/claim',
                              params: { id: String(order.id) },
                            })
                          }
                          size="sm"
                          variant="outline">
                          <ButtonText
                            size="sm"
                            className="text-primary dark:text-primary-strong">
                            Beri Rating &amp; Verifikasi Foto
                          </ButtonText>
                        </Button>
                      )}

                      {merchant && (
                        <>
                          <Divider />
                          <HStack className="items-center justify-between gap-3">
                            <Text size="xs" className="flex-1 text-muted-foreground" numberOfLines={1}>
                              {order.box?.order_schedule_label ?? merchant.address ?? merchant.store_name}
                            </Text>
                            <Button
                              onPress={() =>
                                handleOpenDirections(merchant.latitude, merchant.longitude)
                              }
                              size="sm"
                              variant="outline">
                              <ButtonText
                                size="sm"
                                className="text-primary dark:text-primary-strong">
                                Peta Outlet
                              </ButtonText>
                            </Button>
                          </HStack>
                        </>
                      )}
                    </VStack>
                  </Card>
                );
              })}
            </VStack>
          )}
        </VStack>
      </ScrollView>
    </SafeAreaView>
  );
}
