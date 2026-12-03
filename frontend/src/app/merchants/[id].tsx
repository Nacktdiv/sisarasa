import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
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
import {
  extractApiErrorMessage,
  fetchMerchantDetail,
  resolveApiMediaUrl,
  toggleMerchantBookmark,
} from '@/services/api';
import type { Merchant, SurpriseBox } from '@/types/sisarasa';

export default function MerchantDetailScreen() {
  const { id, lat, lng, mode } = useLocalSearchParams<{
    id: string;
    lat?: string;
    lng?: string;
    mode?: string;
  }>();
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const { user } = useAuth();

  const merchantId = Number(id);
  const parsedLat = lat !== undefined ? Number(lat) : Number.NaN;
  const parsedLng = lng !== undefined ? Number(lng) : Number.NaN;
  const coords =
    Number.isFinite(parsedLat) && Number.isFinite(parsedLng)
      ? { lat: parsedLat, lng: parsedLng }
      : undefined;

  const [merchant, setMerchant] = useState<Merchant | null>(null);
  const [boxes, setBoxes] = useState<SurpriseBox[]>([]);
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'available'>('all');
  const [loading, setLoading] = useState(true);
  const [bookmarkBusy, setBookmarkBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!Number.isFinite(merchantId) || merchantId <= 0) {
      setErrorMessage('ID outlet tidak valid.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    try {
      const response = await fetchMerchantDetail(merchantId, coords);
      setMerchant(response.data.merchant);
      setBoxes(response.data.boxes);
    } catch (error) {
      setErrorMessage(
        extractApiErrorMessage(error, 'Outlet tidak ditemukan atau gagal dimuat.'),
      );
    } finally {
      setLoading(false);
    }
  }, [merchantId, coords?.lat, coords?.lng]);

  useFocusEffect(
    useCallback(() => {
      void loadDetail();
    }, [loadDetail]),
  );

  const handleToggleBookmark = async () => {
    if (!merchant || bookmarkBusy) {
      return;
    }
    if (!user) {
      router.push('/login');
      return;
    }

    setBookmarkBusy(true);
    setFeedbackMessage(null);
    try {
      const res = await toggleMerchantBookmark(merchant.id);
      setMerchant((prev) => (prev ? { ...prev, is_bookmarked: res.data.is_bookmarked } : prev));
      setFeedbackMessage(
        res.data.is_bookmarked
          ? 'Outlet disimpan ke daftar favorit.'
          : 'Outlet dihapus dari daftar favorit.',
      );
    } catch (error) {
      setFeedbackMessage(extractApiErrorMessage(error, 'Gagal memperbarui bookmark.'));
    } finally {
      setBookmarkBusy(false);
    }
  };

  const handleShare = async () => {
    if (!merchant) {
      return;
    }
    try {
      await Share.share({
        message: `Cek Surprise Box dari ${merchant.store_name} di SisaRasa! Ambil pukul ${formatPickupWindow(merchant.pickup_start_time, merchant.pickup_end_time)}.`,
      });
    } catch {
      // Share cancelled by user.
    }
  };

  const visibleBoxes = useMemo(() => {
    if (availabilityFilter === 'available') {
      return boxes.filter((box) => box.stock_available > 0);
    }
    return boxes;
  }, [boxes, availabilityFilter]);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Top Navigation Bar */}
      <View style={[styles.topBar, { borderBottomColor: colors.border }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => router.back()}
          style={[styles.iconBtn, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </Pressable>

        <Text style={[styles.topTitle, { color: colors.text }]} numberOfLines={1}>
          {merchant ? merchant.store_name : 'Detail Outlet'}
        </Text>

        <View style={styles.topActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Bagikan outlet"
            onPress={() => void handleShare()}
            disabled={!merchant}
            style={[styles.iconBtn, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
            <Ionicons name="share-outline" size={20} color={colors.text} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={merchant?.is_bookmarked ? 'Hapus bookmark' : 'Simpan outlet'}
            onPress={() => void handleToggleBookmark()}
            disabled={!merchant || bookmarkBusy}
            style={[
              styles.iconBtn,
              {
                backgroundColor: merchant?.is_bookmarked
                  ? colors.primaryMuted
                  : colors.backgroundElement,
                borderColor: colors.border,
              },
            ]}>
            <Ionicons
              name={merchant?.is_bookmarked ? 'heart' : 'heart-outline'}
              size={20}
              color={merchant?.is_bookmarked ? colors.onPrimaryMuted : colors.text}
            />
          </Pressable>
        </View>
      </View>

      <View style={styles.bannerWrap}>
        <OfflineBanner onRetry={() => void loadDetail()} />
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="small" color={colors.primaryContainer} />
          <Text style={[styles.stateText, { color: colors.textSecondary }]}>
            Memuat informasi outlet...
          </Text>
        </View>
      ) : errorMessage || !merchant ? (
        <View style={styles.centerState}>
          <Ionicons name="alert-circle-outline" size={28} color={colors.danger} />
          <Text style={[styles.stateTitle, { color: colors.text }]}>
            {errorMessage || 'Outlet tidak tersedia'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void loadDetail()}
            style={[styles.primaryBtn, { backgroundColor: colors.primaryContainer }]}>
            <Text style={[styles.primaryBtnText, { color: colors.onPrimary }]}>Coba Lagi</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {feedbackMessage && (
            <View
              style={[
                styles.feedbackBanner,
                { backgroundColor: colors.secondaryMuted, borderColor: colors.border },
              ]}>
              <Text style={[styles.feedbackText, { color: colors.onSecondaryMuted }]}>
                {feedbackMessage}
              </Text>
            </View>
          )}

          {/* Outlet Summary Card */}
          <View
            style={[
              styles.outletCard,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}>
            {(() => {
              const halalColors = getHalalBadgeColors(merchant.halal_status, colors);
              return (
                <View style={styles.badgeRow}>
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: halalColors.backgroundColor },
                    ]}>
                    <Text
                      style={[
                        styles.statusBadgeText,
                        { color: halalColors.textColor },
                      ]}>
                      {getHalalBadgeLabel(merchant.halal_status)}
                    </Text>
                  </View>

                  <View style={styles.ratingRow}>
                    <Ionicons name="star" size={14} color={colors.accent} />
                    <Text style={[styles.ratingText, { color: colors.text }]}>
                      {merchant.reputation_score.toFixed(1)}
                      {(merchant.rating_count ?? 0) > 0 ? ` (${merchant.rating_count})` : ''}
                    </Text>
                    {merchant.distance_km !== undefined && (
                      <Text style={[styles.ratingText, { color: colors.muted }]}>
                        · {merchant.distance_km.toFixed(1)} km
                      </Text>
                    )}
                  </View>
                </View>
              );
            })()}

            <Text style={[styles.outletName, { color: colors.text }]}>
              {merchant.store_name}
            </Text>
            {merchant.address && (
              <Text style={[styles.outletAddress, { color: colors.textSecondary }]}>
                {merchant.address}
              </Text>
            )}

            <View style={[styles.metaStrip, { backgroundColor: colors.backgroundContainer }]}>
              <Ionicons name="time-outline" size={16} color={colors.primary} />
              <Text style={[styles.metaStripText, { color: colors.text }]}>
                Pick-up: {formatPickupWindow(merchant.pickup_start_time, merchant.pickup_end_time)}
              </Text>
            </View>

            {merchant.halal_cert_number && (
              <Text style={[styles.certText, { color: colors.muted }]}>
                No. Sertifikat Halal: {merchant.halal_cert_number}
              </Text>
            )}
          </View>

          {/* Availability Filter */}
          <View style={styles.filterRow}>
            {(
              [
                { id: 'all', label: `Semua Paket (${boxes.length})` },
                { id: 'available', label: 'Stok Tersedia' },
              ] as const
            ).map((tab) => {
              const active = availabilityFilter === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setAvailabilityFilter(tab.id)}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: active ? colors.primaryContainer : colors.backgroundElement,
                      borderColor: active ? colors.primaryContainer : colors.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.filterText,
                      { color: active ? colors.onPrimary : colors.textSecondary },
                    ]}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Surprise Boxes List */}
          {visibleBoxes.length === 0 ? (
            <View
              style={[
                styles.emptyBox,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              ]}>
              <Text style={[styles.stateTitle, { color: colors.text }]}>
                Tidak ada paket pada filter ini
              </Text>
              <Text style={[styles.stateText, { color: colors.textSecondary }]}>
                Stok paket outlet ini sedang habis atau belum diunggah untuk sesi hari ini.
              </Text>
            </View>
          ) : (
            visibleBoxes.map((box) => {
              const soldOut = box.stock_available <= 0;
              const isScheduleClosed = box.is_order_open_now === false;
              const cannotOrder = soldOut || isScheduleClosed;
              const discountPercent = getDiscountPercent(box.original_price, box.discount_price);
              const edibilityMeta = getEdibilityMeta(
                box.edibility_status,
                box.quality_score,
                colors,
              );
              const sampleUri = resolveApiMediaUrl(box.sample_photo_url);

              return (
                <View
                  key={box.id}
                  style={[
                    styles.boxCard,
                    {
                      backgroundColor: colors.backgroundElement,
                      borderColor: colors.border,
                      opacity: soldOut ? 0.72 : 1,
                    },
                  ]}>
                  <View style={styles.asymmetricRow}>
                    <View style={styles.leftBoxInfo}>
                      <View style={styles.boxBadgeRow}>
                        <Text
                          style={[
                            styles.stockInlineText,
                            { color: soldOut ? colors.danger : colors.secondary },
                          ]}>
                          {soldOut ? 'Habis Terjual' : `Tersisa ${box.stock_available}`}
                        </Text>
                        <View
                          style={[
                            styles.stockPill,
                            { backgroundColor: edibilityMeta.backgroundColor },
                          ]}>
                          <Text style={[styles.stockPillText, { color: edibilityMeta.textColor }]}>
                            {edibilityMeta.shortLabel}
                          </Text>
                        </View>
                        {(box.rating_count ?? 0) > 0 && typeof box.rating_avg === 'number' && (
                          <View
                            style={[
                              styles.stockPill,
                              { backgroundColor: colors.backgroundContainer },
                            ]}>
                            <Text style={[styles.stockPillText, { color: colors.text }]}>
                              ★ {box.rating_avg.toFixed(1)} ({box.rating_count})
                            </Text>
                          </View>
                        )}
                      </View>

                      <Text style={[styles.boxTitle, { color: colors.text }]}>{box.title}</Text>
                      {box.description && (
                        <Text
                          style={[styles.boxDesc, { color: colors.textSecondary }]}
                          numberOfLines={2}>
                          {box.description}
                        </Text>
                      )}
                      {box.storage_condition_label && (
                        <Text
                          style={[styles.boxDesc, { color: colors.muted, fontSize: 11 }]}
                          numberOfLines={1}>
                          Simpan: {box.storage_condition_label}
                        </Text>
                      )}
                      {box.order_schedule_label && (
                        <Text
                          style={[
                            styles.boxDesc,
                            {
                              color: isScheduleClosed ? colors.danger : colors.muted,
                              fontSize: 11,
                              fontWeight: isScheduleClosed ? '700' : '500',
                            },
                          ]}
                          numberOfLines={1}>
                          Jadwal Pesan: {box.order_schedule_label}
                        </Text>
                      )}

                      <View style={styles.priceStackRow}>
                        <Text style={[styles.discountPrice, { color: colors.primaryContainer }]}>
                          {formatRupiah(box.discount_price)}
                        </Text>
                        <Text style={[styles.originalPrice, { color: colors.muted }]}>
                          {formatRupiah(box.original_price)}
                        </Text>
                        <View style={[styles.discountPill, { backgroundColor: colors.accentMuted }]}>
                          <Text style={[styles.discountText, { color: colors.accent }]}>
                            -{discountPercent}%
                          </Text>
                        </View>
                      </View>
                    </View>

                    <View style={styles.rightBoxMedia}>
                      <View
                        style={[
                          styles.menuThumbWrap,
                          {
                            backgroundColor: colors.backgroundContainer,
                            borderColor: colors.border,
                          },
                        ]}>
                        {sampleUri ? (
                          <Image
                            source={{ uri: sampleUri }}
                            style={styles.menuThumbImg}
                            contentFit="cover"
                            accessibilityLabel={`Foto sampel ${box.title}`}
                          />
                        ) : (
                          <Image
                            source={require('../../../assets/images/brand-logo.png')}
                            style={styles.menuThumbFallback}
                            contentFit="contain"
                          />
                        )}
                      </View>

                      <Pressable
                        accessibilityRole="button"
                        disabled={cannotOrder}
                        onPress={() => {
                          if (!user) {
                            router.push('/login');
                            return;
                          }
                          router.push({
                            pathname: '/checkout',
                            params: {
                              boxId: String(box.id),
                              merchantId: String(merchant.id),
                              mode: mode === 'delivery' ? 'delivery' : 'pickup',
                            },
                          });
                        }}
                        style={[
                          styles.orderBtn,
                          {
                            backgroundColor: cannotOrder
                              ? colors.backgroundContainer
                              : colors.backgroundElement,
                            borderColor: cannotOrder ? colors.border : colors.primaryContainer,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.orderBtnText,
                            { color: cannotOrder ? colors.muted : colors.primaryContainer },
                          ]}>
                          {soldOut ? 'Habis' : isScheduleClosed ? 'Tutup Jadwal' : '+ Tambah'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>

                  {edibilityMeta.isInedible && (
                    <View style={[styles.compostNotice, { backgroundColor: colors.accentMuted }]}>
                      <Ionicons name="leaf-outline" size={14} color={colors.accent} />
                      <Text style={[styles.compostNoticeText, { color: colors.accent }]}>
                        Tidak layak konsumsi manusia — khusus pakan ternak / kompos.
                      </Text>
                    </View>
                  )}
                </View>
              );
            })
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderBottomWidth: 1,
    gap: Spacing.two,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  bannerWrap: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
  },
  topActions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.two,
  },
  stateTitle: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  stateText: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  primaryBtn: {
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: Radius.pill,
    justifyContent: 'center',
    marginTop: Spacing.two,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  content: {
    padding: Spacing.three,
    gap: Spacing.three,
  },
  feedbackBanner: {
    padding: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  feedbackText: {
    fontSize: 13,
    fontWeight: '600',
  },
  outletCard: {
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
    gap: 8,
  },
  badgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingText: {
    fontSize: 13,
    fontWeight: '700',
  },
  outletName: {
    fontSize: 20,
    fontWeight: '800',
  },
  outletAddress: {
    fontSize: 13,
    lineHeight: 19,
  },
  metaStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: Radius.md,
    marginTop: 2,
  },
  metaStripText: {
    fontSize: 13,
    fontWeight: '600',
  },
  certText: {
    fontSize: 12,
    fontWeight: '500',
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
  filterText: {
    fontSize: 13,
    fontWeight: '600',
  },
  emptyBox: {
    padding: Spacing.four,
    borderRadius: Radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    gap: Spacing.two,
  },
  boxCard: {
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
    gap: 8,
  },
  boxTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  boxBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  asymmetricRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  leftBoxInfo: {
    flex: 1,
    gap: 5,
  },
  stockInlineText: {
    fontSize: 12,
    fontWeight: '700',
  },
  priceStackRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  rightBoxMedia: {
    width: 96,
    alignItems: 'center',
    gap: 8,
  },
  menuThumbWrap: {
    width: 88,
    height: 88,
    borderRadius: Radius.md,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuThumbImg: {
    width: '100%',
    height: '100%',
  },
  menuThumbFallback: {
    width: 52,
    height: 52,
  },
  sampleBanner: {
    width: '100%',
    height: 150,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  compostNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: Radius.sm,
  },
  compostNoticeText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
  },
  stockPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  stockPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  discountPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.sm,
  },
  discountText: {
    fontSize: 12,
    fontWeight: '700',
  },
  boxTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  boxDesc: {
    fontSize: 13,
    lineHeight: 19,
  },
  boxFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    gap: Spacing.two,
  },
  discountPrice: {
    fontSize: 18,
    fontWeight: '800',
  },
  originalPrice: {
    fontSize: 12,
    textDecorationLine: 'line-through',
  },
  orderBtn: {
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: Radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  orderBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
