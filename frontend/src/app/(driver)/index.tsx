import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, useColorScheme } from 'react-native';

import { OfflineBanner } from '@/components/offline-banner';
import { Alert, AlertText } from '@/components/ui/alert';
import { Box } from '@/components/ui/box';
import { Button, ButtonSpinner, ButtonText } from '@/components/ui/button';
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
import { getFirstName, getTimeGreeting } from '@/lib/format';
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
        contentContainerStyle={{ padding: 20 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primaryContainer}
          />
        }>
        <VStack space="lg">
          {/* Driver Header & Online Switch */}
          <HStack space="sm" className="items-center justify-between">
            <VStack className="flex-1 gap-0.5">
              <Text size="sm" className="text-foreground">
                {getTimeGreeting()}
              </Text>
              <Heading size="lg" className="text-primary dark:text-primary-strong">
                {getFirstName(user?.name, 'Kurir')}!
              </Heading>
            </VStack>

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
              <AlertText className="text-xs">{errorMessage}</AlertText>
            </Alert>
          )}

          {!online ? (
            <VStack space="sm" className="items-center py-10">
              <Box className="h-14 w-14 items-center justify-center rounded-full bg-muted">
                <Ionicons name="pause-circle-outline" size={26} color={colors.muted} />
              </Box>
              <Text size="md" bold className="text-foreground">
                Status Sedang Istirahat
              </Text>
              <Text size="xs" className="px-4 text-center text-muted-foreground">
                Aktifkan On Bid untuk menerima tugas pengantaran baru.
              </Text>
            </VStack>
          ) : loading ? (
            <VStack space="sm" className="items-center py-12">
              <Spinner size="small" color={colors.primaryContainer} />
              <Text size="xs" className="text-muted-foreground">
                Mencari tugas pengantaran di sekitar Anda...
              </Text>
            </VStack>
          ) : orders.length === 0 ? (
            <VStack space="sm" className="items-center py-10">
              <Box className="h-14 w-14 items-center justify-center rounded-full bg-muted">
                <Ionicons name="bicycle-outline" size={26} color={colors.primary} />
              </Box>
              <Text size="md" bold className="text-foreground">
                Belum ada order delivery masuk
              </Text>
              <Text size="xs" className="px-4 text-center text-muted-foreground">
                Tarik layar ke bawah untuk menyegarkan antrean pesanan.
              </Text>
            </VStack>
          ) : (
            <VStack space="md">
              {orders.map((order) => {
                const merchant = order.box?.merchant;
                const edibility = getEdibilityMeta(
                  order.box?.edibility_status,
                  order.box?.quality_score,
                  colors,
                );
                const busy = acceptingId === order.id;

                return (
                  <Box
                    key={order.id}
                    className="rounded-2xl border border-border/75 bg-card p-4"
                    style={{
                      shadowColor: '#29211C',
                      shadowOffset: { width: 0, height: 3 },
                      shadowOpacity: 0.06,
                      shadowRadius: 10,
                      elevation: 2,
                    }}>
                    <VStack space="sm">
                      <HStack className="items-center justify-between">
                        <Text size="xs" className="text-muted-foreground">
                          {edibility.shortLabel}
                        </Text>
                        <Text size="sm" bold className="text-primary dark:text-primary-strong">
                          Ongkir +{formatRupiah(order.delivery_fee)}
                        </Text>
                      </HStack>

                      <Heading size="md" className="text-foreground">
                        {order.box?.title ?? 'Surprise Box'} ({order.qr_token})
                      </Heading>

                      <Divider />

                      <VStack space="xs">
                        <Text size="sm" className="text-foreground">
                          Ambil: {merchant?.store_name} ({merchant?.address ?? 'Outlet Kediri'})
                        </Text>
                        <Text size="sm" className="text-foreground">
                          Antar: {order.delivery_address ?? 'Alamat Pembeli'}
                        </Text>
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
                        variant="default"
                        className="h-11 rounded-full">
                        {busy && <ButtonSpinner color={colors.onPrimary} />}
                        <ButtonText size="sm">
                          {busy ? 'Mengambil...' : 'Ambil Tugas Pengantaran'}
                        </ButtonText>
                      </Button>
                    </VStack>
                  </Box>
                );
              })}
            </VStack>
          )}
        </VStack>
      </ScrollView>
    </SafeAreaView>
  );
}
