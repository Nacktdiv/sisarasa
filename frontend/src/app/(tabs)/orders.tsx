import { Ionicons } from '@expo/vector-icons';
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
        contentContainerStyle={{ padding: 16 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primaryContainer}
          />
        }>
        <VStack space="md">
          <VStack space="xs">
            <Heading size="xl" className="text-foreground">
              Pesanan &amp; Tiket
            </Heading>
            <Text size="xs" className="text-muted-foreground leading-4">
              Pantau pengantaran, tunjukkan QR ke kasir, atau beri verifikasi kualitas.
            </Text>
          </VStack>

          <OfflineBanner onRetry={() => void loadOrders()} />

          {!authLoading && !user ? (
            <Card className="items-center p-6">
              <VStack space="sm" className="items-center">
                <Ionicons name="ticket-outline" size={28} color={colors.primary} />
                <Text size="md" bold className="text-foreground text-center">
                  Masuk untuk melihat pesanan Anda
                </Text>
                <Text size="xs" className="text-muted-foreground text-center">
                  Riwayat pembelian dan QR Code self-pickup tersimpan di akun Food Hero.
                </Text>
                <Link href="/login" asChild>
                  <Button variant="default" size="default" className="mt-1">
                    <ButtonText size="sm">Masuk Akun Food Hero</ButtonText>
                  </Button>
                </Link>
              </VStack>
            </Card>
          ) : loading ? (
            <Card className="items-center p-6">
              <VStack space="sm" className="items-center">
                <Spinner size="small" color={colors.primaryContainer} />
                <Text size="xs" className="text-muted-foreground">
                  Memuat daftar pesanan...
                </Text>
              </VStack>
            </Card>
          ) : errorMessage ? (
            <Card className="items-center bg-destructive-muted p-6">
              <VStack space="sm" className="items-center">
                <Ionicons name="alert-circle-outline" size={26} color={colors.danger} />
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
            <Card className="items-center p-6">
              <VStack space="sm" className="items-center">
                <Ionicons name="bag-outline" size={28} color={colors.muted} />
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
            <VStack space="sm">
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
                  <Card key={order.id}>
                    <VStack space="sm">
                      {/* Header Badges + Price */}
                      <HStack space="sm" className="items-center justify-between">
                        <HStack space="xs" className="flex-wrap flex-1">
                          <Badge
                            className="px-2.5 py-0.5"
                            style={{ backgroundColor: statusMeta.backgroundColor }}>
                            <BadgeText
                              className="text-[11px]"
                              style={{ color: statusMeta.textColor }}>
                              {statusMeta.label}
                            </BadgeText>
                          </Badge>
                          <Badge variant="muted" className="px-2.5 py-0.5">
                            <BadgeText className="text-[11px]">
                              {isDelivery ? 'Pesan Antar' : 'Self-Pickup'}
                            </BadgeText>
                          </Badge>
                        </HStack>
                        <Text size="md" bold className="text-primary dark:text-primary-strong">
                          {formatRupiah(order.total_paid)}
                        </Text>
                      </HStack>

                      <VStack space="xs">
                        <Text size="xs" bold className="text-secondary">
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
                          <VStack space="xs">
                            {order.delivery_address && (
                              <Text size="xs" className="text-foreground">
                                Antar ke: {order.delivery_address}
                              </Text>
                            )}
                            {conditionMeta && (
                              <HStack space="xs" className="items-center">
                                <Text size="xs" bold className="text-muted-foreground">
                                  Kondisi:
                                </Text>
                                <Badge
                                  className="px-2 py-0.5"
                                  style={{ backgroundColor: conditionMeta.backgroundColor }}>
                                  <BadgeText
                                    className="text-[11px]"
                                    style={{ color: conditionMeta.textColor }}>
                                    {conditionMeta.label}
                                  </BadgeText>
                                </Badge>
                              </HStack>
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
                                variant="default"
                                className="mt-1">
                                <Ionicons name="map-outline" size={16} color={colors.onPrimary} />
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
                          <VStack space="sm">
                            <VStack
                              space="xs"
                              className="items-center rounded-2xl border border-border bg-white p-4">
                              <QRCode value={order.qr_token} size={164} />
                              <Text size="2xs" bold className="text-muted-foreground pt-1">
                                Tunjukkan QR atau Kode PIN ke kasir outlet
                              </Text>
                            </VStack>

                            <HStack
                              space="sm"
                              className="items-center justify-between rounded-xl border border-border bg-muted px-3.5 py-2.5">
                              <VStack className="flex-1">
                                <Text
                                  size="2xs"
                                  bold
                                  className="text-muted-foreground uppercase tracking-wider">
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
                                <Ionicons name="copy-outline" size={14} color={colors.primary} />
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
                        <Alert variant="success" className="py-2 px-3">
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
                          <VStack space="xs">
                            <Text size="xs" bold className="text-primary dark:text-primary-strong">
                              Info Kesegaran Pangan
                            </Text>
                            <Text size="xs" className="text-muted-foreground leading-4">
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
                              <VStack space="xs">
                                <HStack className="items-center justify-between">
                                  <Text size="xs" bold className="text-foreground">
                                    Verifikasi Kualitas
                                  </Text>
                                  <Badge
                                    className="px-2 py-0.5"
                                    style={{ backgroundColor: claimMeta.backgroundColor }}>
                                    <BadgeText
                                      className="text-[11px]"
                                      style={{ color: claimMeta.textColor }}>
                                      {claimMeta.label}
                                    </BadgeText>
                                  </Badge>
                                </HStack>
                                <Text size="xs" className="text-muted-foreground leading-4">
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
                                  <Ionicons
                                    name="document-text-outline"
                                    size={14}
                                    color={colors.primary}
                                  />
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
                          <Ionicons name="star-outline" size={15} color={colors.primary} />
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
                          <HStack space="sm" className="items-center justify-between">
                            <Text size="xs" className="flex-1 text-muted-foreground" numberOfLines={1}>
                              {order.box?.order_schedule_label ?? merchant.address ?? merchant.store_name}
                            </Text>
                            <Button
                              onPress={() =>
                                handleOpenDirections(merchant.latitude, merchant.longitude)
                              }
                              size="sm"
                              variant="outline">
                              <Ionicons name="navigate-outline" size={14} color={colors.primary} />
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
