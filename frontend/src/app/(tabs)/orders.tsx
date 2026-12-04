import { Ionicons } from '@expo/vector-icons';
import { Link, router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { RefreshControl, useColorScheme } from 'react-native';

import { OfflineBanner } from '@/components/offline-banner';
import { Badge, BadgeText } from '@/components/ui/badge';
import { Button, ButtonText } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 96 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primaryContainer}
          />
        }>
        <VStack className="gap-5">
          <Heading size="xl" className="text-foreground">
            Pesanan
          </Heading>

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
            <Card className="items-center p-4">
              <VStack className="items-center gap-3">
                <Text size="md" bold className="text-foreground text-center">
                  Masuk untuk melihat pesanan Anda
                </Text>
                <Text size="xs" className="text-muted-foreground text-center">
                  Pesanan berlangsung dan seluruh riwayat pembelian tersimpan di akun Food Hero.
                </Text>
                <Link href="/login" asChild>
                  <Button variant="default" size="default">
                    <ButtonText size="sm">Masuk Akun Food Hero</ButtonText>
                  </Button>
                </Link>
              </VStack>
            </Card>
          ) : loading && orders.length === 0 ? (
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
                  Pilih Surprise Box di Beranda untuk mulai menyelamatkan pangan.
                </Text>
                <Link href="/(tabs)" asChild>
                  <Button variant="default" size="sm">
                    <ButtonText size="sm">Cari Surprise Box</ButtonText>
                  </Button>
                </Link>
              </VStack>
            </Card>
          ) : filteredOrders.length === 0 ? (
            <Card className="items-center p-4">
              <VStack className="items-center gap-2">
                <Text size="sm" bold className="text-foreground">
                  Tidak ada pesanan pada kategori ini
                </Text>
                <Button onPress={() => setTabFilter('all')} variant="outline" size="sm">
                  <ButtonText size="sm">Tampilkan Semua</ButtonText>
                </Button>
              </VStack>
            </Card>
          ) : (
            <VStack className="gap-3">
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
                    }>
                    <Card className="p-4">
                      <VStack className="gap-2.5">
                        <HStack className="items-center justify-between gap-2">
                          <Text
                            size="xs"
                            className="flex-1 text-muted-foreground"
                            numberOfLines={1}>
                            {merchant?.store_name ?? 'Mitra SisaRasa'} ·{' '}
                            {isDelivery ? 'Pesan Antar' : 'Ambil Sendiri'}
                          </Text>
                          <Badge
                            className="px-2 py-0.5"
                            style={{ backgroundColor: statusMeta.backgroundColor }}>
                            <BadgeText
                              className="text-xs"
                              style={{ color: statusMeta.textColor }}>
                              {statusMeta.label}
                            </BadgeText>
                          </Badge>
                        </HStack>

                        <VStack className="gap-0.5">
                          <Text size="md" bold className="text-foreground" numberOfLines={1}>
                            {order.box?.title ?? 'Surprise Box'}
                          </Text>
                          <Text size="xs" className="text-muted-foreground" numberOfLines={1}>
                            {order.created_at
                              ? formatDateTimeId(order.created_at)
                              : order.qr_token}
                          </Text>
                        </VStack>

                        <HStack className="items-center justify-between pt-1">
                          <Text size="md" bold className="text-primary dark:text-primary-strong">
                            {formatRupiah(order.total_paid)}
                          </Text>
                          <HStack className="items-center gap-1">
                            <Text
                              size="xs"
                              bold={isOngoing}
                              className={
                                isOngoing
                                  ? 'text-primary dark:text-primary-strong'
                                  : 'text-muted-foreground'
                              }>
                              {isOngoing ? 'Pantau Pesanan' : 'Lihat Detail'}
                            </Text>
                            <Ionicons
                              name="chevron-forward"
                              size={14}
                              color={isOngoing ? colors.primaryContainer : colors.muted}
                            />
                          </HStack>
                        </HStack>
                      </VStack>
                    </Card>
                  </Pressable>
                );
              })}
            </VStack>
          )}
        </VStack>
      </ScrollView>
    </SafeAreaView>
  );
}
