import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, useColorScheme } from 'react-native';

import { OfflineBanner } from '@/components/offline-banner';
import { Alert, AlertText } from '@/components/ui/alert';
import { Badge, BadgeText } from '@/components/ui/badge';
import { Button, ButtonSpinner, ButtonText } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Divider } from '@/components/ui/divider';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { Colors } from '@/constants/theme';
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
          {/* Driver Header & Online Switch */}
          <HStack space="sm" className="items-center justify-between">
            <HStack space="sm" className="flex-1 items-center">
              <Image
                source={require('../../../assets/images/brand-logo.png')}
                style={{ width: 38, height: 38, borderRadius: 19 }}
                contentFit="contain"
                accessibilityLabel="Logo SisaRasa"
              />
              <VStack>
                <Heading size="md" className="text-primary dark:text-primary-strong">
                  SisaRasa Kurir
                </Heading>
                <Text size="xs" className="text-muted-foreground">
                  {user?.name ?? 'Driver'} · Kota Kediri
                </Text>
              </VStack>
            </HStack>

            <HStack space="xs" className="items-center">
              <Text
                size="xs"
                bold
                className={online ? 'text-secondary-muted-foreground' : 'text-muted-foreground'}>
                {online ? 'On Bid' : 'Istirahat'}
              </Text>
              <Switch
                value={online}
                onValueChange={setOnline}
                accessibilityLabel="Status On Bid Kurir"
              />
            </HStack>
          </HStack>

          <OfflineBanner onRetry={() => void loadJobs()} />

          {errorMessage && (
            <Alert variant="destructive">
              <Ionicons name="alert-circle" size={18} color={colors.danger} />
              <AlertText className="text-xs">{errorMessage}</AlertText>
            </Alert>
          )}

          {!online ? (
            <Card className="items-center p-6">
              <VStack space="xs" className="items-center">
                <Ionicons name="pause-circle-outline" size={30} color={colors.muted} />
                <Text size="md" bold className="text-foreground">
                  Status Sedang Istirahat
                </Text>
                <Text size="xs" className="text-muted-foreground text-center">
                  Aktifkan On Bid untuk menerima tugas pengantaran baru.
                </Text>
              </VStack>
            </Card>
          ) : loading ? (
            <Card className="items-center p-6">
              <VStack space="sm" className="items-center">
                <Spinner size="small" color={colors.primaryContainer} />
                <Text size="xs" className="text-muted-foreground">
                  Mencari tugas pengantaran di sekitar Anda...
                </Text>
              </VStack>
            </Card>
          ) : orders.length === 0 ? (
            <Card className="items-center p-6">
              <VStack space="xs" className="items-center">
                <Ionicons name="bicycle-outline" size={30} color={colors.muted} />
                <Text size="md" bold className="text-foreground">
                  Belum ada order delivery masuk
                </Text>
                <Text size="xs" className="text-muted-foreground text-center">
                  Tarik layar ke bawah untuk menyegarkan antrean pesanan.
                </Text>
              </VStack>
            </Card>
          ) : (
            <VStack space="sm">
              {orders.map((order) => {
                const merchant = order.box?.merchant;
                const edibility = getEdibilityMeta(
                  order.box?.edibility_status,
                  order.box?.quality_score,
                  colors,
                );
                const busy = acceptingId === order.id;

                return (
                  <Card key={order.id}>
                    <VStack space="sm">
                      <HStack className="items-center justify-between">
                        <Badge
                          className="px-2.5 py-0.5"
                          style={{ backgroundColor: edibility.backgroundColor }}>
                          <BadgeText className="text-[11px]" style={{ color: edibility.textColor }}>
                            {edibility.shortLabel}
                          </BadgeText>
                        </Badge>
                        <Text size="sm" bold className="text-secondary">
                          Ongkir +{formatRupiah(order.delivery_fee)}
                        </Text>
                      </HStack>

                      <Heading size="md" className="text-foreground">
                        {order.box?.title ?? 'Surprise Box'} ({order.qr_token})
                      </Heading>

                      <Divider />

                      <VStack space="xs">
                        <HStack space="xs" className="items-start">
                          <Ionicons name="storefront" size={15} color={colors.primary} />
                          <Text size="xs" className="flex-1 text-foreground leading-4">
                            Ambil: {merchant?.store_name} — {merchant?.address ?? 'Outlet Kediri'}
                          </Text>
                        </HStack>
                        <HStack space="xs" className="items-start">
                          <Ionicons name="location" size={15} color={colors.secondary} />
                          <Text size="xs" className="flex-1 text-foreground leading-4">
                            Antar: {order.delivery_address ?? 'Alamat Pembeli'}
                          </Text>
                        </HStack>
                        {order.delivery_notes && (
                          <Text size="xs" className="text-muted-foreground">
                            Catatan: {order.delivery_notes}
                          </Text>
                        )}
                      </VStack>

                      <Button
                        disabled={busy}
                        onPress={() => void handleAcceptOrder(order.id)}
                        size="default"
                        variant="default">
                        {busy ? (
                          <ButtonSpinner color={colors.onPrimary} />
                        ) : (
                          <Ionicons
                            name="checkmark-circle-outline"
                            size={18}
                            color={colors.onPrimary}
                          />
                        )}
                        <ButtonText size="sm">
                          {busy ? 'Mengambil...' : 'Ambil Tugas Pengantaran'}
                        </ButtonText>
                      </Button>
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
