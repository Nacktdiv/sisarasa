import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { Link } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OfflineBanner } from '@/components/offline-banner';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import {
  formatPickupWindow,
  formatRupiah,
  getDiscountPercent,
  getEdibilityMeta,
  getHalalBadgeColors,
  getHalalBadgeLabel,
} from '@/lib/format';
import { extractApiErrorMessage, fetchNearbyBoxes, resolveApiMediaUrl } from '@/services/api';
import type { EdibilityStatus, HalalStatus, SurpriseBox } from '@/types/sisarasa';

const DEFAULT_KEDIRI_COORDS = {
  lat: -7.817,
  lng: 112.011,
};

const RADIUS_OPTIONS = [1, 3, 5] as const;

const HALAL_FILTERS: { id: 'all' | HalalStatus; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'verified_mui', label: 'Verified Halal' },
  { id: 'self_declare', label: 'Muslim-Friendly' },
  { id: 'non_halal', label: 'Non-Halal' },
];

const EDIBILITY_FILTERS: { id: 'all' | EdibilityStatus; label: string }[] = [
  { id: 'all', label: 'Semua Kondisi' },
  { id: 'edible', label: 'Layak Makan' },
  { id: 'inedible_compost_feed', label: 'Pakan Ternak / Kompos' },
];

export default function DiscoverScreen() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const { user } = useAuth();

  const [coords, setCoords] = useState(DEFAULT_KEDIRI_COORDS);
  const [locationSource, setLocationSource] = useState<'gps' | 'default'>('default');
  const [locationReady, setLocationReady] = useState(false);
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
        setLocationSource('default');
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
      setLocationSource('gps');
      return resolved;
    } catch {
      setLocationSource('default');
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

  // Resolve GPS once on mount before triggering the initial nearby query.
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
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primaryContainer}
          />
        }>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.brandRow}>
              <Image
                source={require('../../../assets/images/brand-logo.png')}
                style={styles.brandLogo}
                contentFit="contain"
                accessibilityLabel="Logo SisaRasa"
              />
              <Text style={[styles.brand, { color: colors.primary }]}>SisaRasa</Text>
            </View>
            <View style={styles.locationRow}>
              <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
              <Text style={[styles.location, { color: colors.textSecondary }]} numberOfLines={1}>
                {locationSource === 'gps' ? 'GPS Aktif' : 'Kota Kediri (Default)'} · Radius {radiusKm} km
              </Text>
            </View>
          </View>

          <Link href="/login" asChild>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={user ? `Akun ${user.name}` : 'Masuk atau daftar'}
              style={StyleSheet.flatten([
                styles.accountPill,
                {
                  backgroundColor: user ? colors.secondaryMuted : colors.backgroundContainer,
                  borderColor: colors.border,
                },
              ])}>
              <Ionicons
                name={user ? 'person-circle' : 'person-outline'}
                size={18}
                color={user ? colors.onSecondaryMuted : colors.primary}
              />
              <Text
                style={[
                  styles.accountText,
                  { color: user ? colors.onSecondaryMuted : colors.primary },
                ]}
                numberOfLines={1}>
                {user ? user.name.split(' ')[0] : 'Masuk'}
              </Text>
            </Pressable>
          </Link>
        </View>

        <OfflineBanner onRetry={() => void loadBoxes()} />

        <View style={[styles.heroCard, { backgroundColor: colors.primaryContainer }]}>
          <View style={styles.heroTextGroup}>
            <Text style={[styles.heroTag, { color: colors.onPrimary }]}>
              Self-Pickup QR · Hemat 50% hingga 70%
            </Text>
            <Text style={[styles.heroTitle, { color: colors.onPrimary }]}>
              Selamatkan roti dan pangan segar sebelum toko tutup
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.searchBox,
            {
              backgroundColor: colors.backgroundContainer,
              borderColor: colors.border,
            },
          ]}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            value={searchInput}
            onChangeText={setSearchInput}
            placeholder="Cari roti, croissant, atau nama outlet..."
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            accessibilityLabel="Cari Surprise Box atau outlet"
            style={[styles.searchInput, { color: colors.text }]}
          />
          {searchInput.length > 0 && (
            <Pressable
              onPress={() => setSearchInput('')}
              accessibilityRole="button"
              accessibilityLabel="Hapus pencarian"
              style={styles.clearBtn}>
              <Ionicons name="close-circle" size={18} color={colors.muted} />
            </Pressable>
          )}
        </View>

        <View style={styles.filterGroup}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {RADIUS_OPTIONS.map((option) => {
              const active = radiusKm === option;
              return (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setRadiusKm(option)}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: active ? colors.primaryContainer : colors.backgroundElement,
                      borderColor: active ? colors.primaryContainer : colors.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.filterLabel,
                      { color: active ? colors.onPrimary : colors.textSecondary },
                    ]}>
                    Radius {option} km
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {HALAL_FILTERS.map((filter) => {
              const active = halalFilter === filter.id;
              return (
                <Pressable
                  key={filter.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setHalalFilter(filter.id)}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: active ? colors.secondaryContainer : colors.backgroundElement,
                      borderColor: active ? colors.secondaryContainer : colors.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.filterLabel,
                      { color: active ? colors.onPrimary : colors.textSecondary },
                    ]}>
                    {filter.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {EDIBILITY_FILTERS.map((filter) => {
              const active = edibilityFilter === filter.id;
              return (
                <Pressable
                  key={filter.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setEdibilityFilter(filter.id)}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: active ? colors.accent : colors.backgroundElement,
                      borderColor: active ? colors.accent : colors.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.filterLabel,
                      { color: active ? colors.onPrimary : colors.textSecondary },
                    ]}>
                    {filter.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Surprise Box Terdekat ({boxes.length})
          </Text>
        </View>

        {loading ? (
          <View
            style={[
              styles.stateCard,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}>
            <ActivityIndicator size="small" color={colors.primaryContainer} />
            <Text style={[styles.stateTitle, { color: colors.text }]}>
              Mencari Surprise Box terdekat...
            </Text>
          </View>
        ) : errorMessage ? (
          <View
            style={[
              styles.stateCard,
              { backgroundColor: colors.dangerMuted, borderColor: colors.border },
            ]}>
            <Ionicons name="alert-circle-outline" size={24} color={colors.danger} />
            <Text style={[styles.stateTitle, { color: colors.text }]}>
              Gagal Memuat Data Outlet
            </Text>
            <Text style={[styles.stateDescription, { color: colors.textSecondary }]}>
              {errorMessage}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void loadBoxes()}
              style={[styles.retryButton, { backgroundColor: colors.primaryContainer }]}>
              <Text style={[styles.retryButtonText, { color: colors.onPrimary }]}>Coba Lagi</Text>
            </Pressable>
          </View>
        ) : boxes.length === 0 ? (
          <View
            style={[
              styles.stateCard,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}>
            <Ionicons name="basket-outline" size={26} color={colors.muted} />
            <Text style={[styles.stateTitle, { color: colors.text }]}>
              {hasActiveFilter
                ? 'Tidak ada Surprise Box yang cocok dengan filter'
                : `Belum ada Surprise Box di radius ${radiusKm} km`}
            </Text>
            <Text style={[styles.stateDescription, { color: colors.textSecondary }]}>
              Coba perluas radius ke 5 km atau atur ulang filter pencarian.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={resetFilters}
              style={[
                styles.secondaryButton,
                { backgroundColor: colors.backgroundContainer, borderColor: colors.border },
              ]}>
              <Text style={[styles.secondaryButtonText, { color: colors.primary }]}>
                {hasActiveFilter ? 'Reset Filter & Pencarian' : 'Perluas Radius ke 5 km'}
              </Text>
            </Pressable>
          </View>
        ) : (
          boxes.map((box) => {
            const merchant = box.merchant;
            if (!merchant) {
              return null;
            }
            const discountPercent = getDiscountPercent(box.original_price, box.discount_price);
            const halalColors = getHalalBadgeColors(merchant.halal_status, colors);
            const edibilityMeta = getEdibilityMeta(box.edibility_status, box.quality_score, colors);
            const sampleUri = resolveApiMediaUrl(box.sample_photo_url);

            return (
              <Link
                key={box.id}
                href={{
                  pathname: '/merchants/[id]',
                  params: {
                    id: String(merchant.id),
                    lat: String(coords.lat),
                    lng: String(coords.lng),
                  },
                }}
                asChild>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Buka menu outlet ${merchant.store_name}, ${box.title}`}
                  style={StyleSheet.flatten([
                    styles.card,
                    {
                      backgroundColor: colors.backgroundElement,
                      borderColor: colors.border,
                    },
                  ])}>
                  <View style={styles.cardTop}>
                    <View style={styles.badgeCluster}>
                      <View
                        style={[
                          styles.halalBadge,
                          { backgroundColor: halalColors.backgroundColor },
                        ]}>
                        <Text style={[styles.badgeText, { color: halalColors.textColor }]}>
                          {getHalalBadgeLabel(merchant.halal_status)}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.halalBadge,
                          { backgroundColor: edibilityMeta.backgroundColor },
                        ]}>
                        <Text style={[styles.badgeText, { color: edibilityMeta.textColor }]}>
                          {edibilityMeta.shortLabel}
                        </Text>
                      </View>
                    </View>

                    <Text style={[styles.metaText, { color: colors.muted }]}>
                      {merchant.distance_km !== undefined
                        ? `${merchant.distance_km.toFixed(1)} km · `
                        : ''}
                      Tersisa {box.stock_available}
                    </Text>
                  </View>

                  <View style={styles.cardBodyRow}>
                    {sampleUri && (
                      <Image
                        source={{ uri: sampleUri }}
                        style={[styles.sampleThumb, { borderColor: colors.border }]}
                        contentFit="cover"
                        accessibilityLabel={`Sampel ${box.title}`}
                      />
                    )}
                    <View style={styles.cardTextCol}>
                      <Text style={[styles.storeName, { color: colors.secondary }]}>
                        {merchant.store_name}
                      </Text>
                      <Text style={[styles.boxTitle, { color: colors.text }]}>{box.title}</Text>
                      {edibilityMeta.isInedible && (
                        <Text style={[styles.compostHint, { color: colors.accent }]}>
                          Khusus pakan ternak / kompos (bukan konsumsi manusia)
                        </Text>
                      )}
                    </View>
                  </View>

                  <View style={styles.pickupBadgeRow}>
                    <View
                      style={[
                        styles.pickupPill,
                        { backgroundColor: colors.backgroundContainer },
                      ]}>
                      <Ionicons name="time-outline" size={13} color={colors.textSecondary} />
                      <Text style={[styles.pickupText, { color: colors.textSecondary }]}>
                        Ambil {formatPickupWindow(merchant.pickup_start_time, merchant.pickup_end_time)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.priceRow}>
                    <View style={styles.priceGroup}>
                      <Text style={[styles.discountPrice, { color: colors.primary }]}>
                        {formatRupiah(box.discount_price)}
                      </Text>
                      <Text style={[styles.originalPrice, { color: colors.muted }]}>
                        {formatRupiah(box.original_price)}
                      </Text>
                    </View>
                    <View style={[styles.discountPill, { backgroundColor: colors.accentMuted }]}>
                      <Text style={[styles.discountLabel, { color: colors.accent }]}>
                        -{discountPercent}%
                      </Text>
                    </View>
                  </View>
                </Pressable>
              </Link>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: Spacing.three,
    gap: Spacing.three,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.two,
  },
  headerLeft: {
    flex: 1,
    minWidth: 0,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandLogo: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  brand: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  location: {
    fontSize: 13,
    fontWeight: '500',
  },
  accountPill: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: 130,
  },
  accountText: {
    fontSize: 13,
    fontWeight: '700',
  },
  heroCard: {
    borderRadius: Radius.lg,
    padding: Spacing.three,
  },
  heroTextGroup: {
    gap: 4,
  },
  heroTag: {
    fontSize: 12,
    fontWeight: '700',
    opacity: 0.92,
  },
  heroTitle: {
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 23,
  },
  searchBox: {
    minHeight: 46,
    borderRadius: Radius.pill,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 10,
  },
  clearBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -10,
  },
  filterGroup: {
    gap: Spacing.two,
  },
  filterRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  filterChip: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: Radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
  },
  filterLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  stateCard: {
    padding: Spacing.four,
    borderRadius: Radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    gap: Spacing.two,
  },
  stateTitle: {
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  stateDescription: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 6,
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: Radius.pill,
    justifyContent: 'center',
  },
  retryButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryButton: {
    marginTop: 6,
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: Radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
  },
  secondaryButtonText: {
    fontSize: 13,
    fontWeight: '700',
  },
  card: {
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
    gap: 6,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  badgeCluster: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  cardBodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sampleThumb: {
    width: 68,
    height: 68,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  cardTextCol: {
    flex: 1,
    gap: 2,
  },
  compostHint: {
    fontSize: 11,
    fontWeight: '700',
  },
  halalBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  metaText: {
    fontSize: 12,
    fontWeight: '600',
  },
  storeName: {
    fontSize: 13,
    fontWeight: '700',
  },
  boxTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  pickupBadgeRow: {
    flexDirection: 'row',
    marginTop: 2,
  },
  pickupPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.sm,
  },
  pickupText: {
    fontSize: 12,
    fontWeight: '600',
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  priceGroup: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  discountPrice: {
    fontSize: 18,
    fontWeight: '800',
  },
  originalPrice: {
    fontSize: 13,
    textDecorationLine: 'line-through',
  },
  discountPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.sm,
  },
  discountLabel: {
    fontSize: 12,
    fontWeight: '800',
  },
});
