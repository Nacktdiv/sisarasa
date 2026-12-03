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
import { Colors, FontFamily, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import {
  formatRupiah,
  getDiscountPercent,
  getEdibilityMeta,
  getHalalBadgeColors,
  getHalalBadgeLabel,
} from '@/lib/format';
import { extractApiErrorMessage, fetchNearbyBoxes, resolveApiMediaUrl } from '@/services/api';
import type { EdibilityStatus, FulfillmentType, HalalStatus, SurpriseBox } from '@/types/sisarasa';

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

export default function DiscoverScreen() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const { user } = useAuth();

  const [coords, setCoords] = useState(DEFAULT_KEDIRI_COORDS);
  const [locationSource, setLocationSource] = useState<'gps' | 'default'>('default');
  const [locationReady, setLocationReady] = useState(false);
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
      {/* Sticky Top App Bar matching Stitch Beranda */}
      <View
        style={[
          styles.topBar,
          { backgroundColor: colors.backgroundElement, borderBottomColor: colors.border },
        ]}>
        <View style={styles.topLeft}>
          <Image
            source={require('../../../assets/images/brand-logo.png')}
            style={[styles.brandLogo, { borderColor: colors.border }]}
            contentFit="contain"
            accessibilityLabel="Logo SisaRasa"
          />
          <View style={styles.locationBlock}>
            <Text style={[styles.eyebrowText, { color: colors.textSecondary }]}>
              {preferredMode === 'delivery' ? 'ANTAR KE LOKASI' : 'OUTLET TERDEKAT'}
            </Text>
            <View style={styles.locationRow}>
              <Text style={[styles.locationTitle, { color: colors.text }]} numberOfLines={1}>
                {locationSource === 'gps' ? 'GPS Aktif' : 'Kota Kediri'} · {radiusKm} km
              </Text>
              <Ionicons name="chevron-down" size={14} color={colors.textSecondary} />
            </View>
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
              size={17}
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
        <OfflineBanner onRetry={() => void loadBoxes()} />

        {/* Segmented Fulfillment Switch (Ambil Sendiri / Pesan Antar) matching Stitch */}
        <View style={[styles.fulfillmentWrap, { backgroundColor: colors.backgroundContainer }]}>
          {(
            [
              { id: 'pickup', label: 'Ambil Sendiri', icon: 'bag-handle-outline' },
              { id: 'delivery', label: 'Pesan Antar', icon: 'bicycle-outline' },
            ] as const
          ).map((item) => {
            const active = preferredMode === item.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setPreferredMode(item.id)}
                style={[
                  styles.fulfillmentBtn,
                  active && { backgroundColor: colors.primaryContainer },
                ]}>
                <Ionicons
                  name={item.icon}
                  size={16}
                  color={active ? colors.onPrimary : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.fulfillmentLabel,
                    { color: active ? colors.onPrimary : colors.textSecondary },
                  ]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Flash Surplus Promo Hero Card matching Stitch */}
        <View style={styles.heroCard}>
          <View style={styles.heroLeft}>
            <View style={[styles.heroBadge, { backgroundColor: colors.primaryContainer }]}>
              <Text style={[styles.heroBadgeText, { color: colors.onPrimary }]}>FLASH SURPLUS</Text>
            </View>
            <Text style={styles.heroTitle}>Diskon s/d 70%</Text>
            <Text style={styles.heroSubtitle}>
              Ambil atau pesan antar roti &amp; pangan segar sebelum toko tutup
            </Text>
          </View>
          <Image
            source={require('../../../assets/images/brand-logo.png')}
            style={styles.heroEmblem}
            contentFit="contain"
          />
        </View>

        {/* 4 Category Shortcut Tiles matching Stitch */}
        <View style={styles.categoryGrid}>
          {(
            [
              {
                key: 'all',
                label: 'Semua',
                icon: 'apps-outline',
                active: edibilityFilter === 'all' && halalFilter === 'all',
                onPress: () => {
                  setEdibilityFilter('all');
                  setHalalFilter('all');
                },
              },
              {
                key: 'edible',
                label: 'Layak Makan',
                icon: 'restaurant-outline',
                active: edibilityFilter === 'edible',
                onPress: () => setEdibilityFilter((p) => (p === 'edible' ? 'all' : 'edible')),
              },
              {
                key: 'compost',
                label: 'Kompos/Pakan',
                icon: 'leaf-outline',
                active: edibilityFilter === 'inedible_compost_feed',
                onPress: () =>
                  setEdibilityFilter((p) =>
                    p === 'inedible_compost_feed' ? 'all' : 'inedible_compost_feed',
                  ),
              },
              {
                key: 'halal',
                label: 'Verified Halal',
                icon: 'shield-checkmark-outline',
                active: halalFilter === 'verified_mui',
                onPress: () =>
                  setHalalFilter((p) => (p === 'verified_mui' ? 'all' : 'verified_mui')),
              },
            ] as const
          ).map((cat) => (
            <Pressable
              key={cat.key}
              accessibilityRole="button"
              onPress={cat.onPress}
              style={[
                styles.categoryTile,
                {
                  backgroundColor: colors.backgroundElement,
                  borderColor: cat.active ? colors.primaryContainer : colors.border,
                },
              ]}>
              <View
                style={[
                  styles.categoryIconCircle,
                  {
                    backgroundColor: cat.active
                      ? colors.primaryContainer
                      : colors.backgroundContainer,
                  },
                ]}>
                <Ionicons
                  name={cat.icon}
                  size={20}
                  color={cat.active ? colors.onPrimary : colors.primaryContainer}
                />
              </View>
              <Text style={[styles.categoryLabel, { color: colors.text }]} numberOfLines={1}>
                {cat.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Search Input */}
        <View
          style={[
            styles.searchBox,
            {
              backgroundColor: colors.backgroundElement,
              borderColor: colors.border,
            },
          ]}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            value={searchInput}
            onChangeText={setSearchInput}
            placeholder="Cari roti, croissant, kompos, atau nama outlet..."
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

        {/* Radius & Halal Quick Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}>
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
          {HALAL_FILTERS.filter((f) => f.id !== 'all').map((filter) => {
            const active = halalFilter === filter.id;
            return (
              <Pressable
                key={filter.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setHalalFilter(active ? 'all' : filter.id)}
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

        <View style={styles.sectionHeader}>
          <View>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Outlet Penyelamat Terdekat ({boxes.length})
            </Text>
            <Text style={[styles.sectionSub, { color: colors.textSecondary }]}>
              Surplus segar dan terverifikasi AI siap diselamatkan
            </Text>
          </View>
          {hasActiveFilter && (
            <Pressable accessibilityRole="button" onPress={resetFilters}>
              <Text style={[styles.resetLink, { color: colors.primaryContainer }]}>Reset</Text>
            </Pressable>
          )}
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
            <Ionicons name="basket-outline" size={28} color={colors.muted} />
            <Text style={[styles.stateTitle, { color: colors.text }]}>
              Belum ada Surprise Box di sekitar sini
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
                  accessibilityLabel={`Buka menu outlet ${merchant.store_name}, ${box.title}`}
                  style={StyleSheet.flatten([
                    styles.card,
                    {
                      backgroundColor: isDisabledCard
                        ? colors.backgroundContainer
                        : colors.backgroundElement,
                      borderColor: colors.border,
                      opacity: isDisabledCard ? 0.62 : 1,
                    },
                  ])}>
                  <View style={styles.cardMainRow}>
                    <View
                      style={[
                        styles.thumbWrap,
                        { backgroundColor: colors.backgroundContainer, borderColor: colors.border },
                      ]}>
                      {sampleUri ? (
                        <Image
                          source={{ uri: sampleUri }}
                          style={[styles.thumbImage, isDisabledCard && { opacity: 0.45 }]}
                          contentFit="cover"
                          accessibilityLabel={`Sampel ${box.title}`}
                        />
                      ) : (
                        <Image
                          source={require('../../../assets/images/brand-logo.png')}
                          style={[styles.thumbPlaceholderLogo, isDisabledCard && { opacity: 0.45 }]}
                          contentFit="contain"
                        />
                      )}
                      {isDisabledCard ? (
                        <View
                          style={[
                            styles.discountTag,
                            { backgroundColor: 'rgba(34, 26, 21, 0.78)' },
                          ]}>
                          <Text style={[styles.discountTagText, { color: '#FFFFFF' }]}>
                            {isSoldOut ? 'HABIS' : 'TUTUP'}
                          </Text>
                        </View>
                      ) : (
                        <View style={[styles.discountTag, { backgroundColor: colors.accentMuted }]}>
                          <Text style={[styles.discountTagText, { color: colors.accent }]}>
                            -{discountPercent}%
                          </Text>
                        </View>
                      )}
                    </View>

                    <View style={styles.cardInfoCol}>
                      <View style={styles.titleStarRow}>
                        <Text
                          style={[
                            styles.storeTitle,
                            { color: isDisabledCard ? colors.muted : colors.text },
                          ]}
                          numberOfLines={1}>
                          {merchant.store_name}
                        </Text>
                        <View style={styles.starWrap}>
                          <Ionicons name="star" size={13} color="#E28724" />
                          <Text style={[styles.starText, { color: colors.text }]}>
                            {merchant.reputation_score.toFixed(1)}
                            {(merchant.rating_count ?? 0) > 0 ? ` (${merchant.rating_count})` : ''}
                          </Text>
                        </View>
                      </View>

                      <Text style={[styles.boxTitle, { color: colors.textSecondary }]} numberOfLines={1}>
                        {box.title}
                        {(box.rating_count ?? 0) > 0 && typeof box.rating_avg === 'number'
                          ? ` · ★ ${box.rating_avg.toFixed(1)}`
                          : ''}
                        {merchant.distance_km !== undefined
                          ? ` · ${merchant.distance_km.toFixed(1)} km`
                          : ''}
                      </Text>

                      <View style={styles.inlinePillsRow}>
                        <View
                          style={[
                            styles.miniPill,
                            { backgroundColor: colors.secondaryMuted },
                          ]}>
                          <Text style={[styles.miniPillText, { color: colors.onSecondaryMuted }]}>
                            Sisa {box.stock_available} Box
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.miniPill,
                            { backgroundColor: edibilityMeta.backgroundColor },
                          ]}>
                          <Text style={[styles.miniPillText, { color: edibilityMeta.textColor }]}>
                            {edibilityMeta.shortLabel}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.miniPill,
                            { backgroundColor: halalColors.backgroundColor },
                          ]}>
                          <Text style={[styles.miniPillText, { color: halalColors.textColor }]}>
                            {getHalalBadgeLabel(merchant.halal_status)}
                          </Text>
                        </View>
                      </View>

                      <Text style={[styles.windowHint, { color: colors.muted }]}>
                        Jadwal Pesan: {box.order_schedule_label ?? 'Setiap Hari · Bebas Jam Pesan'}
                      </Text>
                      {box.is_order_open_now === false && (
                        <Text style={[styles.windowHint, { color: colors.danger, fontWeight: '700' }]}>
                          Melewati jam penerimaan pesanan — sementara dinonaktifkan
                        </Text>
                      )}
                    </View>
                  </View>

                  <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
                    <View style={styles.priceGroup}>
                      <Text style={[styles.mulaiLabel, { color: colors.textSecondary }]}>Mulai</Text>
                      <Text
                        style={[
                          styles.discountPrice,
                          { color: isDisabledCard ? colors.muted : colors.primaryContainer },
                        ]}>
                        {formatRupiah(box.discount_price)}
                      </Text>
                      <Text style={[styles.originalPrice, { color: colors.muted }]}>
                        {formatRupiah(box.original_price)}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.pilihBtn,
                        {
                          backgroundColor:
                            box.is_order_open_now === false
                              ? colors.backgroundContainer
                              : colors.primaryContainer,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.pilihBtnText,
                          {
                            color:
                              box.is_order_open_now === false ? colors.muted : colors.onPrimary,
                          },
                        ]}>
                        {box.is_order_open_now === false ? 'Tutup' : 'Pilih'}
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
  container: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: Spacing.two,
  },
  topLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  brandLogo: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
  },
  locationBlock: { flex: 1, minWidth: 0 },
  eyebrowText: {
    fontFamily: FontFamily.semibold,
    fontSize: 10,
    letterSpacing: 0.6,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 1,
  },
  locationTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  accountPill: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: Radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: 125,
  },
  accountText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  content: {
    padding: Spacing.three,
    gap: 12,
    paddingBottom: Spacing.five,
  },
  fulfillmentWrap: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: Radius.md,
  },
  fulfillmentBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: Radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  fulfillmentLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  heroCard: {
    borderRadius: Radius.lg,
    padding: Spacing.three,
    backgroundColor: '#2B1D16',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  heroLeft: { flex: 1, gap: 4 },
  heroBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 2,
  },
  heroBadgeText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    letterSpacing: 0.6,
  },
  heroTitle: {
    fontFamily: FontFamily.extrabold,
    fontSize: 19,
    color: '#FFFFFF',
  },
  heroSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    lineHeight: 17,
    color: '#F5E5DD',
  },
  heroEmblem: {
    width: 64,
    height: 64,
    borderRadius: 32,
  },
  categoryGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  categoryTile: {
    flex: 1,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 4,
    alignItems: 'center',
    gap: 6,
  },
  categoryIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryLabel: {
    fontFamily: FontFamily.semibold,
    fontSize: 11,
    textAlign: 'center',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    minHeight: 46,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 13,
    paddingVertical: 10,
  },
  clearBtn: {
    minWidth: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterChip: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
  },
  filterLabel: {
    fontFamily: FontFamily.semibold,
    fontSize: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: 2,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
  },
  sectionSub: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    marginTop: 1,
  },
  resetLink: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  stateCard: {
    padding: Spacing.four,
    borderRadius: Radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    gap: Spacing.two,
  },
  stateTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    textAlign: 'center',
  },
  stateDescription: {
    fontFamily: FontFamily.regular,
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
    fontFamily: FontFamily.bold,
    fontSize: 14,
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
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
  card: {
    padding: 12,
    borderRadius: Radius.lg,
    borderWidth: 1,
    gap: 10,
  },
  cardMainRow: {
    flexDirection: 'row',
    gap: 12,
  },
  thumbWrap: {
    width: 84,
    height: 84,
    borderRadius: Radius.md,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  thumbPlaceholderLogo: {
    width: 52,
    height: 52,
  },
  discountTag: {
    position: 'absolute',
    top: 4,
    left: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  discountTagText: {
    fontFamily: FontFamily.extrabold,
    fontSize: 10,
  },
  cardInfoCol: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'space-between',
    gap: 4,
  },
  titleStarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  storeTitle: {
    flex: 1,
    fontFamily: FontFamily.bold,
    fontSize: 15,
  },
  starWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  starText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  boxTitle: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
  inlinePillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  miniPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  miniPillText: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
  },
  windowHint: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: 10,
  },
  priceGroup: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  mulaiLabel: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
  },
  discountPrice: {
    fontFamily: FontFamily.extrabold,
    fontSize: 15,
  },
  originalPrice: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    textDecorationLine: 'line-through',
  },
  pilihBtn: {
    minHeight: 34,
    paddingHorizontal: 18,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pilihBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
});
