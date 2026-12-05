import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Link, router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { RefreshControl, useColorScheme } from 'react-native';
import Animated, { FadeIn, FadeInDown, useReducedMotion } from 'react-native-reanimated';

import { OfflineBanner } from '@/components/offline-banner';
import { Badge, BadgeText } from '@/components/ui/badge';
import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { Pressable } from '@/components/ui/pressable';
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
import { VStack } from '@/components/ui/vstack';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import {
  formatDateTimeId,
  formatRupiah,
  getOrderLifecycleMeta,
  resolveOrderLifecycleStatus,
} from '@/lib/format';
import { extractApiErrorMessage, fetchOrders } from '@/services/api';
import type { Order, OrderLifecycleStatus } from '@/types/sisarasa';

type OrderTabFilter = 'all' | 'ongoing' | 'history';

const ONGOING_STATUSES = new Set<OrderLifecycleStatus>([
  'belum_dibayar',
  'mencari_driver',
  'diproses',
  'diambil',
  'diantar',
]);

export default function OrdersScreen() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const reducedMotion = useReducedMotion();
  const { user, loading: authLoading } = useAuth();

  const [orders, setOrders] = useState<Order[]>([]);
  const [tabFilter, setTabFilter] = useState<OrderTabFilter>('all');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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
        extractApiErrorMessage(error, 'Gagal memuat daftar pesanan Anda.'),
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

  const filteredOrders = useMemo(() => {
    if (tabFilter === 'all') {
      return orders;
    }
    return orders.filter((order) => {
      const status = resolveOrderLifecycleStatus(order);
      const isOngoing = ONGOING_STATUSES.has(status);
      return tabFilter === 'ongoing' ? isOngoing : !isOngoing;
    });
  }, [orders, tabFilter]);

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 36 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primaryContainer}
          />
        }>
        <VStack className="gap-6">
          {Boolean(user) && (
            <HStack className="items-baseline justify-between pt-2">
              <Heading size="xl" className="text-foreground">
                Pesanan
              </Heading>
              {orders.length > 0 && (
                <Text size="xs" className="text-muted-foreground">
                  {orders.length} transaksi
                </Text>
              )}
            </HStack>
          )}

          <OfflineBanner onRetry={() => void loadOrders()} />

          {Boolean(user) && orders.length > 0 && (
            <Tabs
              value={tabFilter}
              onValueChange={(value: string) => setTabFilter(value as OrderTabFilter)}
              variant="filled">
              <TabsList stretch>
                <TabsIndicator />
                <TabsTrigger value="all" className="min-h-[40px] flex-1">
                  <TabsTriggerText>Semua ({orders.length})</TabsTriggerText>
                </TabsTrigger>
                <TabsTrigger value="ongoing" className="min-h-[40px] flex-1">
                  <TabsTriggerText>Berlangsung</TabsTriggerText>
                </TabsTrigger>
                <TabsTrigger value="history" className="min-h-[40px] flex-1">
                  <TabsTriggerText>Riwayat</TabsTriggerText>
                </TabsTrigger>
              </TabsList>
            </Tabs>
          )}

          {!authLoading && !user ? (
            <Animated.View entering={reducedMotion ? undefined : FadeInDown.duration(220)}>
              <VStack className="gap-6 pt-4">
                <HStack className="items-center gap-4">
                  <Image
                    source={require('../../../assets/images/brand-logo.png')}
                    style={{ width: 72, height: 72, borderRadius: 14 }}
                    contentFit="contain"
                    accessibilityLabel="Logo SisaRasa"
                  />

                  <VStack className="min-w-0 flex-1 gap-1">
                    <Heading size="xl" className="text-foreground">
                      Masuk untuk melihat pesanan
                    </Heading>
                    <Text size="xs" className="text-muted-foreground">
                      Pantau pesanan berlangsung dan riwayat pembelian Anda.
                    </Text>
                  </VStack>
                </HStack>

                <VStack className="gap-2.5">
                  <HStack className="items-center gap-3.5 rounded-2xl bg-secondary-muted/85 px-4 py-3.5">
                    <Box className="h-10 w-10 items-center justify-center rounded-full bg-card/85">
                      <Ionicons name="qr-code-outline" size={19} color={colors.secondary} />
                    </Box>
                    <VStack className="min-w-0 flex-1 gap-0.5">
                      <Text size="sm" bold className="text-secondary-muted-foreground">
                        Tiket QR &amp; Lacak Live
                      </Text>
                      <Text size="xs" className="text-secondary-muted-foreground">
                        Tunjukkan QR kasir atau pantau posisi kurir di peta.
                      </Text>
                    </VStack>
                  </HStack>

                  <HStack className="items-center gap-3.5 rounded-2xl bg-muted px-4 py-3.5">
                    <Box className="h-10 w-10 items-center justify-center rounded-full bg-card">
                      <Ionicons name="time-outline" size={19} color={colors.primary} />
                    </Box>
                    <VStack className="min-w-0 flex-1 gap-0.5">
                      <Text size="sm" bold className="text-foreground">
                        Riwayat Penyelamatan Pangan
                      </Text>
                      <Text size="xs" className="text-muted-foreground">
                        Semua transaksi dan verifikasi kualitas tersimpan rapi.
                      </Text>
                    </VStack>
                  </HStack>
                </VStack>

                <Link href="/login" asChild>
                  <Button variant="default" size="lg" className="h-12 w-full rounded-full">
                    <ButtonText size="sm">Masuk Akun Food Hero</ButtonText>
                  </Button>
                </Link>
              </VStack>
            </Animated.View>
          ) : loading && orders.length === 0 ? (
            <VStack className="items-center gap-3 py-12">
              <Spinner size="small" color={colors.primaryContainer} />
              <Text size="sm" className="text-muted-foreground">
                Memuat daftar pesanan...
              </Text>
            </VStack>
          ) : errorMessage ? (
            <VStack className="items-center gap-3 py-10">
              <Box className="h-14 w-14 items-center justify-center rounded-full bg-destructive-muted">
                <Ionicons name="cloud-offline-outline" size={24} color={colors.danger} />
              </Box>
              <VStack className="items-center gap-1">
                <Text size="md" bold className="text-foreground">
                  Gagal Memuat Pesanan
                </Text>
                <Text size="xs" className="px-4 text-center text-muted-foreground">
                  {errorMessage}
                </Text>
              </VStack>
              <Button
                onPress={() => void loadOrders()}
                variant="default"
                size="sm"
                className="rounded-full px-6">
                <ButtonText size="sm">Coba Lagi</ButtonText>
              </Button>
            </VStack>
          ) : orders.length === 0 ? (
            <VStack className="items-center gap-3 py-10">
              <Box className="h-14 w-14 items-center justify-center rounded-full bg-muted">
                <Ionicons name="bag-handle-outline" size={24} color={colors.primary} />
              </Box>
              <VStack className="items-center gap-1">
                <Text size="md" bold className="text-foreground">
                  Belum ada pesanan
                </Text>
                <Text size="xs" className="px-4 text-center text-muted-foreground">
                  Pilih Surprise Box di Beranda untuk mulai menyelamatkan pangan.
                </Text>
              </VStack>
              <Link href="/(tabs)" asChild>
                <Button variant="default" size="sm" className="rounded-full px-6">
                  <ButtonText size="sm">Cari Surprise Box</ButtonText>
                </Button>
              </Link>
            </VStack>
          ) : filteredOrders.length === 0 ? (
            <VStack className="items-center gap-3 py-10">
              <Box className="h-12 w-12 items-center justify-center rounded-full bg-muted">
                <Ionicons name="filter-outline" size={20} color={colors.muted} />
              </Box>
              <Text size="sm" bold className="text-foreground">
                Tidak ada pesanan pada kategori ini
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setTabFilter('all')}
                className="min-h-[38px] items-center justify-center rounded-full bg-muted px-5 active:opacity-75">
                <Text size="xs" bold className="text-foreground">
                  Tampilkan Semua
                </Text>
              </Pressable>
            </VStack>
          ) : (
            <Animated.View entering={reducedMotion ? undefined : FadeIn.duration(180)}>
              <VStack className="gap-2.5">
                {filteredOrders.map((order) => {
                  const isDelivery = order.fulfillment_type === 'delivery';
                  const lifecycle = resolveOrderLifecycleStatus(order);
                  const statusMeta = getOrderLifecycleMeta(lifecycle, colors);
                  const merchant = order.box?.merchant;
                  const isOngoing = ONGOING_STATUSES.has(lifecycle);

                  return (
                    <Pressable
                      key={order.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Buka detail pesanan ${order.box?.title ?? 'Surprise Box'}`}
                      onPress={() =>
                        router.push({
                          pathname: '/orders/[id]',
                          params: { id: String(order.id) },
                        })
                      }
                      className={
                        isOngoing
                          ? 'rounded-2xl border border-border/75 bg-card px-4 py-4 active:opacity-85'
                          : 'rounded-2xl bg-muted/70 px-4 py-3.5 active:bg-muted'
                      }
                      style={
                        isOngoing
                          ? {
                              shadowColor: '#29211C',
                              shadowOffset: { width: 0, height: 3 },
                              shadowOpacity: 0.06,
                              shadowRadius: 10,
                              elevation: 2,
                            }
                          : undefined
                      }>
                      <HStack className="items-start gap-3.5">
                        <Box
                          className={
                            isOngoing
                              ? 'mt-0.5 h-10 w-10 items-center justify-center rounded-full bg-muted'
                              : 'mt-0.5 h-10 w-10 items-center justify-center rounded-full bg-card'
                          }>
                          <Ionicons
                            name={isDelivery ? 'bicycle-outline' : 'bag-handle-outline'}
                            size={19}
                            color={isOngoing ? colors.primary : colors.muted}
                          />
                        </Box>

                        <VStack className="min-w-0 flex-1 gap-1.5">
                          <HStack className="items-center justify-between gap-2">
                            <Text
                              size="xs"
                              className="flex-1 text-muted-foreground"
                              numberOfLines={1}>
                              {merchant?.store_name ?? 'Mitra SisaRasa'} ·{' '}
                              {isDelivery ? 'Pesan Antar' : 'Ambil Sendiri'}
                            </Text>
                            <Badge
                              className="rounded-full px-2.5 py-0.5"
                              style={{ backgroundColor: statusMeta.backgroundColor }}>
                              <BadgeText
                                className="text-[11px]"
                                style={{ color: statusMeta.textColor }}>
                                {statusMeta.label}
                              </BadgeText>
                            </Badge>
                          </HStack>

                          <Text size="md" bold className="text-foreground" numberOfLines={1}>
                            {order.box?.title ?? 'Surprise Box'}
                          </Text>

                          <HStack className="items-center justify-between pt-0.5">
                            <Text size="xs" className="text-muted-foreground" numberOfLines={1}>
                              {order.created_at
                                ? formatDateTimeId(order.created_at)
                                : order.qr_token}
                            </Text>

                            <HStack className="items-center gap-1.5">
                              <Text
                                size="sm"
                                bold
                                className={
                                  isOngoing
                                    ? 'text-primary dark:text-primary-strong'
                                    : 'text-foreground'
                                }>
                                {formatRupiah(order.total_paid)}
                              </Text>
                              <Ionicons
                                name="chevron-forward"
                                size={15}
                                color={isOngoing ? colors.primaryContainer : colors.muted}
                              />
                            </HStack>
                          </HStack>

                          {isOngoing && (
                            <Text
                              size="xs"
                              bold
                              className="text-primary dark:text-primary-strong">
                              Pantau Pesanan
                            </Text>
                          )}
                        </VStack>
                      </HStack>
                    </Pressable>
                  );
                })}
              </VStack>
            </Animated.View>
          )}
        </VStack>
      </ScrollView>
    </SafeAreaView>
  );
}
