import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshControl, useColorScheme } from 'react-native';

import { BoxDetailModal } from '@/components/box-detail-modal';
import { OfflineBanner } from '@/components/offline-banner';
import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { Input, InputField, InputSlot } from '@/components/ui/input';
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
  formatRupiah,
  getFirstName,
  getTimeGreeting,
  resolveOrderLifecycleStatus,
} from '@/lib/format';
import {
  extractApiErrorMessage,
  fetchNearbyBoxes,
  fetchOrders,
  resolveApiMediaUrl,
} from '@/services/api';
import type { EdibilityStatus, FulfillmentType, HalalStatus, SurpriseBox } from '@/types/sisarasa';

const DEFAULT_KEDIRI_COORDS = {
  lat: -7.817,
  lng: 112.011,
};

const RADIUS_OPTIONS = [1, 3, 5] as const;

const EDIBILITY_FILTERS: { id: EdibilityStatus; label: string }[] = [
  { id: 'edible', label: 'Layak Makan' },
  { id: 'inedible_compost_feed', label: 'Kompos/Pakan' },
];

const HALAL_FILTERS: { id: HalalStatus; label: string }[] = [
  { id: 'verified_mui', label: 'Verified Halal' },
  { id: 'self_declare', label: 'Muslim-Friendly' },
];

export default function DiscoverScreen() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const { user } = useAuth();

  const [coords, setCoords] = useState(DEFAULT_KEDIRI_COORDS);
  const [locationReady, setLocationReady] = useState(false);
  const [hasActiveOrder, setHasActiveOrder] = useState(false);
  const [preferredMode, setPreferredMode] = useState<FulfillmentType>('pickup');
  const [radiusKm, setRadiusKm] = useState<1 | 3 | 5>(3);
  const [halalFilter, setHalalFilter] = useState<'all' | HalalStatus>('all');
  const [edibilityFilter, setEdibilityFilter] = useState<'all' | EdibilityStatus>('all');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  const [boxes, setBoxes] = useState<SurpriseBox[]>([]);
  const [selectedBox, setSelectedBox] = useState<SurpriseBox | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const requestCounterRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const resolveDeviceLocation = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        return DEFAULT_KEDIRI_COORDS;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const resolved = {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
      };
      setCoords(resolved);
      return resolved;
    } catch {
      return DEFAULT_KEDIRI_COORDS;
    }
  }, []);

  const loadBoxes = useCallback(
    async (targetCoords = coords) => {
      const reqId = ++requestCounterRef.current;
      setLoading(true);
      setErrorMessage(null);

      try {
        const response = await fetchNearbyBoxes({
          lat: targetCoords.lat,
          lng: targetCoords.lng,
          radius: radiusKm,
          halal_status: halalFilter === 'all' ? undefined : halalFilter,
          edibility_status: edibilityFilter === 'all' ? undefined : edibilityFilter,
          q: debouncedQuery || undefined,
        });

        if (reqId !== requestCounterRef.current) {
          return;
        }
        setBoxes(response.data);
      } catch (error) {
        if (reqId !== requestCounterRef.current) {
          return;
        }
        setErrorMessage(
          extractApiErrorMessage(
            error,
            'Gagal memuat Surprise Box terdekat. Periksa koneksi backend Anda.',
          ),
        );
      } finally {
        if (reqId === requestCounterRef.current) {
          setLoading(false);
        }
      }
    },
    [coords, radiusKm, halalFilter, edibilityFilter, debouncedQuery],
  );

  useEffect(() => {
    let active = true;
    void (async () => {
      const resolved = await resolveDeviceLocation();
      if (active) {
        setCoords(resolved);
        setLocationReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [resolveDeviceLocation]);

  useEffect(() => {
    if (!locationReady) {
      return;
    }
    void loadBoxes();
  }, [locationReady, loadBoxes]);

  useFocusEffect(
    useCallback(() => {
      if (!user) {
        setHasActiveOrder(false);
        return;
      }
      let cancelled = false;
      fetchOrders()
        .then((response) => {
          if (cancelled) {
            return;
          }
          const activeStatuses = new Set([
            'belum_dibayar',
            'mencari_driver',
            'diproses',
            'diambil',
            'diantar',
          ]);
          const active = response.data.some((order) =>
            activeStatuses.has(resolveOrderLifecycleStatus(order)),
          );
          setHasActiveOrder(active);
        })
        .catch(() => {
          if (!cancelled) {
            setHasActiveOrder(false);
          }
        });
      return () => {
        cancelled = true;
      };
    }, [user]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    const resolved = await resolveDeviceLocation();
    await loadBoxes(resolved);
    setRefreshing(false);
  }, [resolveDeviceLocation, loadBoxes]);

  const hasActiveFilter =
    debouncedQuery !== '' || halalFilter !== 'all' || edibilityFilter !== 'all';

  const resetFilters = () => {
    setSearchInput('');
    setDebouncedQuery('');
    setHalalFilter('all');
    setEdibilityFilter('all');
    setRadiusKm(5);
  };

  const cycleRadius = () => {
    const idx = RADIUS_OPTIONS.indexOf(radiusKm);
    const next = RADIUS_OPTIONS[(idx + 1) % RADIUS_OPTIONS.length];
    setRadiusKm(next);
  };

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Personal Greeting Header */}
      <HStack className="items-center justify-between gap-3 bg-background px-5 pt-3 pb-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={user ? `Akun ${user.name}` : 'Masuk atau daftar akun'}
          onPress={() => router.push('/login')}
          className="flex-1 min-w-0 py-1">
          <VStack className="gap-0.5">
            <Text size="sm" className="text-foreground">
              {getTimeGreeting()}
            </Text>
            <Heading
              size="lg"
              className="text-primary dark:text-primary-strong"
              isTruncated
              numberOfLines={1}>
              {getFirstName(user?.name, 'Food Hero')}!
            </Heading>
          </VStack>
        </Pressable>

        <Button
          accessibilityLabel="Status pesanan dan notifikasi"
          onPress={() => router.push(user ? '/(tabs)/orders' : '/login')}
          size="icon"
          variant="ghost">
          <Box className="relative">
            <Ionicons name="notifications-outline" size={22} color={colors.text} />
            {hasActiveOrder && (
              <Box className="absolute right-0 top-0 h-2 w-2 rounded-full bg-primary" />
            )}
          </Box>
        </Button>
      </HStack>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 96 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primaryContainer}
          />
        }>
        <VStack className="gap-5">
          <OfflineBanner onRetry={() => void loadBoxes()} />

          {/* Mode Tabs */}
          <Tabs
            value={preferredMode}
            onValueChange={(value: string) => setPreferredMode(value as FulfillmentType)}
            variant="filled">
            <TabsList stretch>
              <TabsIndicator />
              <TabsTrigger value="pickup" className="min-h-[40px] flex-1">
                <TabsTriggerText>Ambil Sendiri</TabsTriggerText>
              </TabsTrigger>
              <TabsTrigger value="delivery" className="min-h-[40px] flex-1">
                <TabsTriggerText>Pesan Antar</TabsTriggerText>
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {/* Search & Compact Filters */}
          <VStack className="gap-3">
            <Input className="bg-card rounded-xl">
              <InputSlot className="pl-4">
                <Ionicons name="search" size={18} color={colors.muted} />
              </InputSlot>
              <InputField
                value={searchInput}
                onChangeText={setSearchInput}
                placeholder="Cari roti, kue, atau nama toko..."
                placeholderTextColor={colors.muted}
                returnKeyType="search"
                accessibilityLabel="Cari Surprise Box atau outlet"
              />
              {searchInput.length > 0 && (
                <InputSlot
                  onPress={() => setSearchInput('')}
                  accessibilityRole="button"
                  accessibilityLabel="Hapus pencarian"
                  className="min-h-[44px] min-w-[44px]">
                  <Ionicons name="close-circle" size={18} color={colors.muted} />
                </InputSlot>
              )}
            </Input>

            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <HStack className="gap-2">
                <Button
                  accessibilityState={{ selected: !hasActiveFilter }}
                  onPress={resetFilters}
                  size="sm"
                  variant={!hasActiveFilter ? 'default' : 'outline'}>
                  <ButtonText size="sm">Semua</ButtonText>
                </Button>

                {EDIBILITY_FILTERS.map((cat) => {
                  const active = edibilityFilter === cat.id;
                  return (
                    <Button
                      key={cat.id}
                      accessibilityState={{ selected: active }}
                      onPress={() => setEdibilityFilter(active ? 'all' : cat.id)}
                      size="sm"
                      variant={active ? 'default' : 'outline'}>
                      <ButtonText size="sm">{cat.label}</ButtonText>
                    </Button>
                  );
                })}

                {HALAL_FILTERS.map((filter) => {
                  const active = halalFilter === filter.id;
                  return (
                    <Button
                      key={filter.id}
                      accessibilityState={{ selected: active }}
                      onPress={() => setHalalFilter(active ? 'all' : filter.id)}
                      size="sm"
                      variant={active ? 'secondary' : 'outline'}>
                      <ButtonText size="sm">{filter.label}</ButtonText>
                    </Button>
                  );
                })}
              </HStack>
            </ScrollView>
          </VStack>

          {/* Catalog Section Header */}
          <HStack className="items-center justify-between">
            <Heading size="md" className="text-foreground">
              Katalog Terdekat ({boxes.length})
            </Heading>
            <Button
              size="sm"
              variant="outline"
              onPress={cycleRadius}
              accessibilityLabel={`Radius pencarian ${radiusKm} kilometer, ketuk untuk ubah`}>
              <ButtonText size="sm">Radius {radiusKm} km</ButtonText>
            </Button>
          </HStack>

          {loading ? (
            <Card className="items-center p-4">
              <VStack className="items-center gap-3">
                <Spinner size="small" color={colors.primaryContainer} />
                <Text size="sm" bold className="text-foreground">
                  Memuat katalog terdekat...
                </Text>
              </VStack>
            </Card>
          ) : errorMessage ? (
            <Card className="items-center bg-destructive-muted p-4">
              <VStack className="items-center gap-3">
                <Text size="sm" bold className="text-foreground">
                  Gagal Memuat Katalog
                </Text>
                <Text size="xs" className="text-muted-foreground text-center">
                  {errorMessage}
                </Text>
                <Button onPress={() => void loadBoxes()} variant="default" size="sm">
                  <ButtonText size="sm">Coba Lagi</ButtonText>
                </Button>
              </VStack>
            </Card>
          ) : boxes.length === 0 ? (
            <Card className="items-center p-4">
              <VStack className="items-center gap-3">
                <Text size="sm" bold className="text-foreground text-center">
                  Belum ada produk di sekitar sini
                </Text>
                <Text size="xs" className="text-muted-foreground text-center">
                  Perluas radius ke 5 km atau atur ulang filter pencarian.
                </Text>
                <Button onPress={resetFilters} variant="outline" size="sm">
                  <ButtonText size="sm" className="text-primary dark:text-primary-strong">
                    {hasActiveFilter ? 'Reset Filter' : 'Perluas ke 5 km'}
                  </ButtonText>
                </Button>
              </VStack>
            </Card>
          ) : (
            <Box className="flex-row flex-wrap justify-between gap-y-3">
              {boxes.map((box) => {
                if (!box.merchant) {
                  return null;
                }
                const sampleUri = resolveApiMediaUrl(box.sample_photo_url);
                const isScheduleClosed = box.is_order_open_now === false;
                const isSoldOut = box.stock_available <= 0;
                const isDisabledCard = isScheduleClosed || isSoldOut;

                return (
                  <Pressable
                    key={box.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Lihat detail ${box.title}`}
                    onPress={() => setSelectedBox(box)}
                    className="w-[48.5%]">
                    <Card
                      className={
                        isDisabledCard
                          ? 'items-center gap-2 bg-muted p-3 opacity-60'
                          : 'items-center gap-2 p-3'
                      }>
                      <Box className="h-32 w-full items-center justify-center overflow-hidden rounded-xl bg-muted">
                        {sampleUri ? (
                          <Image
                            source={{ uri: sampleUri }}
                            style={{
                              width: '100%',
                              height: 128,
                              opacity: isDisabledCard ? 0.45 : 1,
                            }}
                            contentFit="cover"
                            accessibilityLabel={`Foto ${box.title}`}
                          />
                        ) : (
                          <Image
                            source={require('../../../assets/images/brand-logo.png')}
                            style={{
                              width: 52,
                              height: 52,
                              opacity: isDisabledCard ? 0.45 : 1,
                            }}
                            contentFit="contain"
                          />
                        )}
                      </Box>

                      <Text
                        size="sm"
                        bold
                        className={
                          isDisabledCard
                            ? 'min-h-[38px] text-center text-muted-foreground'
                            : 'min-h-[38px] text-center text-foreground'
                        }
                        numberOfLines={2}>
                        {box.title}
                      </Text>

                      <VStack className="items-center gap-0.5">
                        <Text
                          size="xs"
                          strikeThrough
                          className="text-center text-muted-foreground">
                          {formatRupiah(box.original_price)}
                        </Text>
                        <Text
                          size="sm"
                          bold
                          className={
                            isDisabledCard
                              ? 'text-center text-muted-foreground'
                              : 'text-center text-primary dark:text-primary-strong'
                          }>
                          {formatRupiah(box.discount_price)}
                        </Text>
                      </VStack>
                    </Card>
                  </Pressable>
                );
              })}
            </Box>
          )}
        </VStack>
      </ScrollView>

      <BoxDetailModal
        box={selectedBox}
        mode={preferredMode}
        coords={coords}
        showVisitStore
        onClose={() => setSelectedBox(null)}
      />
    </SafeAreaView>
  );
}
