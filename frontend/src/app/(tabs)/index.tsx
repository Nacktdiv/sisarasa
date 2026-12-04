import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { Link, router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshControl, useColorScheme } from 'react-native';

import { OfflineBanner } from '@/components/offline-banner';
import { Badge, BadgeText } from '@/components/ui/badge';
import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Divider } from '@/components/ui/divider';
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
  getDiscountPercent,
  getEdibilityMeta,
  getFirstName,
  getHalalBadgeColors,
  getHalalBadgeLabel,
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
  { id: 'non_halal', label: 'Non-Halal' },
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
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 20 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primaryContainer}
          />
        }>
        <VStack className="gap-4">
          <OfflineBanner onRetry={() => void loadBoxes()} />

          {/* Mode Tabs */}
          <Tabs
            value={preferredMode}
            onValueChange={(value: string) => setPreferredMode(value as FulfillmentType)}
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

          {/* Search Field */}
          <Input className="bg-card rounded-xl">
            <InputSlot className="pl-4">
              <Ionicons name="search" size={18} color={colors.muted} />
            </InputSlot>
            <InputField
              value={searchInput}
              onChangeText={setSearchInput}
              placeholder="Cari roti, kompos, atau outlet..."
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

          {/* Unified Horizontal Filters */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <HStack className="gap-3">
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

              {RADIUS_OPTIONS.map((option) => {
                const active = radiusKm === option;
                return (
                  <Button
                    key={option}
                    accessibilityState={{ selected: active }}
                    onPress={() => setRadiusKm(option)}
                    size="sm"
                    variant={active ? 'default' : 'outline'}>
                    <ButtonText size="sm">{option} km</ButtonText>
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

          {/* Outlet Header */}
          <HStack className="items-center justify-between">
            <Heading size="md" className="text-foreground">
              Outlet Terdekat ({boxes.length})
            </Heading>
            {hasActiveFilter && (
              <Button size="sm" variant="link" onPress={resetFilters}>
                <ButtonText size="sm">Reset Filter</ButtonText>
              </Button>
            )}
          </HStack>

          {loading ? (
            <Card className="items-center p-4">
              <VStack className="items-center gap-3">
                <Spinner size="small" color={colors.primaryContainer} />
                <Text size="sm" bold className="text-foreground">
                  Mencari Surprise Box terdekat...
                </Text>
              </VStack>
            </Card>
          ) : errorMessage ? (
            <Card className="items-center bg-destructive-muted p-4">
              <VStack className="items-center gap-3">
                <Text size="sm" bold className="text-foreground">
                  Gagal Memuat Data Outlet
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
                  Belum ada Surprise Box di sekitar sini
                </Text>
                <Text size="xs" className="text-muted-foreground text-center">
                  Coba perluas radius ke 5 km atau atur ulang filter pencarian.
                </Text>
                <Button onPress={resetFilters} variant="outline" size="sm">
                  <ButtonText size="sm" className="text-primary dark:text-primary-strong">
                    {hasActiveFilter ? 'Reset Filter' : 'Perluas ke 5 km'}
                  </ButtonText>
                </Button>
              </VStack>
            </Card>
          ) : (
            <VStack className="gap-3">
              {boxes.map((box) => {
                const merchant = box.merchant;
                if (!merchant) {
                  return null;
                }
                const discountPercent = getDiscountPercent(box.original_price, box.discount_price);
                const halalColors = getHalalBadgeColors(merchant.halal_status, colors);
                const edibilityMeta = getEdibilityMeta(
                  box.edibility_status,
                  box.quality_score,
                  colors,
                );
                const sampleUri = resolveApiMediaUrl(box.sample_photo_url);
                const isScheduleClosed = box.is_order_open_now === false;
                const isSoldOut = box.stock_available <= 0;
                const isDisabledCard = isScheduleClosed || isSoldOut;

                return (
                  <Link
                    key={box.id}
                    href={{
                      pathname: '/merchants/[id]',
                      params: {
                        id: String(merchant.id),
                        lat: String(coords.lat),
                        lng: String(coords.lng),
                        mode: preferredMode,
                      },
                    }}
                    asChild>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Buka menu outlet ${merchant.store_name}, ${box.title}`}>
                      <Card className={isDisabledCard ? 'bg-muted p-4 opacity-70' : 'p-4'}>
                        <VStack className="gap-3">
                          <HStack className="items-start gap-3">
                            <Box className="h-[84px] w-[84px] rounded-xl overflow-hidden border border-border bg-muted items-center justify-center">
                              {sampleUri ? (
                                <Image
                                  source={{ uri: sampleUri }}
                                  style={{ width: 84, height: 84, opacity: isDisabledCard ? 0.45 : 1 }}
                                  contentFit="cover"
                                  accessibilityLabel={`Sampel ${box.title}`}
                                />
                              ) : (
                                <Image
                                  source={require('../../../assets/images/brand-logo.png')}
                                  style={{ width: 44, height: 44, opacity: isDisabledCard ? 0.45 : 1 }}
                                  contentFit="contain"
                                />
                              )}
                            </Box>

                            <VStack className="flex-1 min-w-0 gap-1">
                              <HStack className="items-center justify-between gap-1">
                                <Text
                                  size="md"
                                  bold
                                  className={
                                    isDisabledCard ? 'flex-1 text-muted-foreground' : 'flex-1 text-foreground'
                                  }
                                  numberOfLines={1}>
                                  {merchant.store_name}
                                </Text>
                                <Text size="xs" bold className="text-foreground">
                                  ★ {merchant.reputation_score.toFixed(1)}
                                  {(merchant.rating_count ?? 0) > 0
                                    ? ` (${merchant.rating_count})`
                                    : ''}
                                </Text>
                              </HStack>

                              <Text size="xs" className="text-muted-foreground" numberOfLines={1}>
                                {box.title}
                                {(box.rating_count ?? 0) > 0 && typeof box.rating_avg === 'number'
                                  ? ` · ★ ${box.rating_avg.toFixed(1)}`
                                  : ''}
                                {merchant.distance_km !== undefined
                                  ? ` · ${merchant.distance_km.toFixed(1)} km`
                                  : ''}
                              </Text>

                              <Text size="xs" className="text-muted-foreground">
                                {isSoldOut ? 'Habis' : `Sisa ${box.stock_available}`} ·{' '}
                                {edibilityMeta.shortLabel}
                              </Text>
                              <HStack className="flex-wrap">
                                <Badge
                                  className="px-2 py-1"
                                  style={{ backgroundColor: halalColors.backgroundColor }}>
                                  <BadgeText
                                    className="text-xs"
                                    style={{ color: halalColors.textColor }}>
                                    {getHalalBadgeLabel(merchant.halal_status)}
                                  </BadgeText>
                                </Badge>
                              </HStack>

                              <Text
                                size="xs"
                                bold={isScheduleClosed}
                                className={
                                  isScheduleClosed ? 'text-destructive' : 'text-muted-foreground'
                                }>
                                {isScheduleClosed
                                  ? `Tutup · ${box.order_schedule_label ?? 'di luar jam pesan'}`
                                  : `Jadwal: ${box.order_schedule_label ?? 'Setiap Hari'}`}
                              </Text>
                            </VStack>
                          </HStack>

                          <Divider />

                          <HStack className="items-center justify-between">
                            <HStack className="items-baseline gap-1">
                              <Text
                                size="md"
                                bold
                                className={
                                  isDisabledCard
                                    ? 'text-muted-foreground'
                                    : 'text-primary dark:text-primary-strong'
                                }>
                                {formatRupiah(box.discount_price)}
                              </Text>
                              <Text size="xs" strikeThrough className="text-muted-foreground">
                                {formatRupiah(box.original_price)}
                              </Text>
                            </HStack>

                            {!isDisabledCard && (
                              <Text size="xs" className="text-muted-foreground">
                                -{discountPercent}%
                              </Text>
                            )}
                          </HStack>
                        </VStack>
                      </Card>
                    </Pressable>
                  </Link>
                );
              })}
            </VStack>
          )}
        </VStack>
      </ScrollView>
    </SafeAreaView>
  );
}
