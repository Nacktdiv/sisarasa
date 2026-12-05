import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshControl, useColorScheme } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';

import { BoxDetailModal } from '@/components/box-detail-modal';
import { CatalogBoxCard } from '@/components/catalog-box-card';
import { OfflineBanner } from '@/components/offline-banner';
import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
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
  getFirstName,
  getTimeGreeting,
  resolveOrderLifecycleStatus,
} from '@/lib/format';
import {
  extractApiErrorMessage,
  fetchNearbyBoxes,
  fetchOrders,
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
  const reducedMotion = useReducedMotion();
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
      {/* Unboxed Personal Greeting Header */}
      <HStack className="items-center justify-between gap-3 bg-background px-5 pt-3 pb-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={user ? `Profil ${user.name}` : 'Masuk atau daftar akun'}
          onPress={() => router.push(user ? '/(tabs)/profile' : '/login')}
          className="min-w-0 flex-1 py-1 active:opacity-75">
          <VStack className="gap-0.5">
            <Text size="xs" className="text-muted-foreground">
              {getTimeGreeting()}
            </Text>
            <Heading size="xl" className="text-foreground" isTruncated numberOfLines={1}>
              {getFirstName(user?.name, 'Food Hero')}!
            </Heading>
          </VStack>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Status pesanan dan notifikasi"
          onPress={() => router.push(user ? '/(tabs)/orders' : '/login')}
          className="h-11 w-11 items-center justify-center rounded-full bg-muted active:opacity-75">
          <Box className="relative">
            <Ionicons name="notifications-outline" size={20} color={colors.text} />
            {hasActiveOrder && (
              <Box className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-primary" />
            )}
          </Box>
        </Pressable>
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

          {/* Soft Pill Search & Tonal Filter Chips */}
          <VStack className="gap-3">
            <Input className="h-12 rounded-full border-0 bg-muted px-1">
              <InputSlot className="pl-3.5">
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
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: !hasActiveFilter }}
                  onPress={resetFilters}
                  className={
                    !hasActiveFilter
                      ? 'min-h-[36px] items-center justify-center rounded-full bg-primary px-4 active:opacity-80'
                      : 'min-h-[36px] items-center justify-center rounded-full bg-muted px-4 active:opacity-80'
                  }>
                  <Text
                    size="xs"
                    bold
                    className={!hasActiveFilter ? 'text-primary-foreground' : 'text-foreground'}>
                    Semua
                  </Text>
                </Pressable>

                {EDIBILITY_FILTERS.map((cat) => {
                  const active = edibilityFilter === cat.id;
                  return (
                    <Pressable
                      key={cat.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => setEdibilityFilter(active ? 'all' : cat.id)}
                      className={
                        active
                          ? 'min-h-[36px] items-center justify-center rounded-full bg-primary px-4 active:opacity-80'
                          : 'min-h-[36px] items-center justify-center rounded-full bg-muted px-4 active:opacity-80'
                      }>
                      <Text
                        size="xs"
                        bold
                        className={active ? 'text-primary-foreground' : 'text-foreground'}>
                        {cat.label}
                      </Text>
                    </Pressable>
                  );
                })}

                {HALAL_FILTERS.map((filter) => {
                  const active = halalFilter === filter.id;
                  return (
                    <Pressable
                      key={filter.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => setHalalFilter(active ? 'all' : filter.id)}
                      className={
                        active
                          ? 'min-h-[36px] items-center justify-center rounded-full bg-secondary px-4 active:opacity-80'
                          : 'min-h-[36px] items-center justify-center rounded-full bg-muted px-4 active:opacity-80'
                      }>
                      <Text
                        size="xs"
                        bold
                        className={active ? 'text-secondary-foreground' : 'text-foreground'}>
                        {filter.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </HStack>
            </ScrollView>
          </VStack>

          {/* Catalog Section Header */}
          <HStack className="items-center justify-between pt-1">
            <HStack className="items-baseline gap-2">
              <Heading size="md" className="text-foreground">
                Katalog Terdekat
              </Heading>
              <Text size="xs" className="text-muted-foreground">
                {boxes.length} paket
              </Text>
            </HStack>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Radius pencarian ${radiusKm} kilometer, ketuk untuk ubah`}
              onPress={cycleRadius}
              className="min-h-[36px] flex-row items-center gap-1.5 rounded-full bg-muted px-3.5 active:opacity-75">
              <Ionicons name="location-outline" size={14} color={colors.primary} />
              <Text size="xs" bold className="text-foreground">
                {radiusKm} km
              </Text>
            </Pressable>
          </HStack>

          {loading ? (
            <VStack className="items-center gap-3 py-12">
              <Spinner size="small" color={colors.primaryContainer} />
              <Text size="sm" className="text-muted-foreground">
                Memuat katalog terdekat...
              </Text>
            </VStack>
          ) : errorMessage ? (
            <VStack className="items-center gap-3 py-10">
              <Box className="h-14 w-14 items-center justify-center rounded-full bg-destructive-muted">
                <Ionicons name="cloud-offline-outline" size={24} color={colors.danger} />
              </Box>
              <VStack className="items-center gap-1">
                <Text size="md" bold className="text-foreground">
                  Gagal Memuat Katalog
                </Text>
                <Text size="xs" className="px-4 text-center text-muted-foreground">
                  {errorMessage}
                </Text>
              </VStack>
              <Button
                onPress={() => void loadBoxes()}
                variant="default"
                size="sm"
                className="rounded-full px-6">
                <ButtonText size="sm">Coba Lagi</ButtonText>
              </Button>
            </VStack>
          ) : boxes.length === 0 ? (
            <VStack className="items-center gap-3 py-10">
              <Box className="h-14 w-14 items-center justify-center rounded-full bg-muted">
                <Ionicons name="basket-outline" size={24} color={colors.primary} />
              </Box>
              <VStack className="items-center gap-1">
                <Text size="md" bold className="text-center text-foreground">
                  Belum ada produk di sekitar sini
                </Text>
                <Text size="xs" className="px-4 text-center text-muted-foreground">
                  Perluas radius ke 5 km atau atur ulang filter pencarian.
                </Text>
              </VStack>
              <Pressable
                accessibilityRole="button"
                onPress={resetFilters}
                className="min-h-[40px] items-center justify-center rounded-full bg-muted px-6 active:opacity-75">
                <Text size="xs" bold className="text-primary dark:text-primary-strong">
                  {hasActiveFilter ? 'Reset Filter' : 'Perluas ke 5 km'}
                </Text>
              </Pressable>
            </VStack>
          ) : (
            <Animated.View entering={reducedMotion ? undefined : FadeIn.duration(180)}>
              <Box className="flex-row flex-wrap justify-between gap-y-3">
                {boxes.map((box) =>
                  box.merchant ? (
                    <CatalogBoxCard
                      key={box.id}
                      box={box}
                      onPress={() => setSelectedBox(box)}
                    />
                  ) : null,
                )}
              </Box>
            </Animated.View>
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
