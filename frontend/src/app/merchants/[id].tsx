import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Share, useColorScheme } from 'react-native';

import { OfflineBanner } from '@/components/offline-banner';
import { Alert, AlertText } from '@/components/ui/alert';
import { Badge, BadgeText } from '@/components/ui/badge';
import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Divider } from '@/components/ui/divider';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Spinner } from '@/components/ui/spinner';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import {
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
        message: `Cek Surprise Box dari ${merchant.store_name} di SisaRasa! Selamatkan makanan berkualitas dengan harga hemat.`,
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
    <SafeAreaView className="flex-1 bg-background">
      {/* Top Bar */}
      <HStack
        space="sm"
        className="items-center justify-between border-b border-border bg-card px-4 py-2.5">
        <Button
          accessibilityLabel="Kembali"
          onPress={() => router.back()}
          size="icon"
          variant="outline">
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </Button>

        <Heading size="sm" className="flex-1 text-center text-foreground" isTruncated numberOfLines={1}>
          {merchant ? merchant.store_name : 'Detail Outlet'}
        </Heading>

        <HStack space="xs">
          <Button
            accessibilityLabel="Bagikan outlet"
            onPress={() => void handleShare()}
            disabled={!merchant}
            size="icon"
            variant="outline">
            <Ionicons name="share-outline" size={18} color={colors.text} />
          </Button>
          <Button
            accessibilityLabel={merchant?.is_bookmarked ? 'Hapus bookmark' : 'Simpan outlet'}
            onPress={() => void handleToggleBookmark()}
            disabled={!merchant || bookmarkBusy}
            size="icon"
            variant={merchant?.is_bookmarked ? 'default' : 'outline'}>
            <Ionicons
              name={merchant?.is_bookmarked ? 'heart' : 'heart-outline'}
              size={18}
              color={merchant?.is_bookmarked ? colors.onPrimary : colors.text}
            />
          </Button>
        </HStack>
      </HStack>

      <Box className="px-4 pt-3">
        <OfflineBanner onRetry={() => void loadDetail()} />
      </Box>

      {loading ? (
        <VStack space="sm" className="flex-1 items-center justify-center p-6">
          <Spinner size="small" color={colors.primaryContainer} />
          <Text size="sm" className="text-muted-foreground">
            Memuat informasi outlet...
          </Text>
        </VStack>
      ) : errorMessage || !merchant ? (
        <VStack space="md" className="flex-1 items-center justify-center p-6">
          <Ionicons name="alert-circle-outline" size={28} color={colors.danger} />
          <Text size="md" bold className="text-foreground text-center">
            {errorMessage || 'Outlet tidak tersedia'}
          </Text>
          <Button onPress={() => void loadDetail()} variant="default" size="default">
            <ButtonText size="sm">Coba Lagi</ButtonText>
          </Button>
        </VStack>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16 }}>
          <VStack space="md">
            {feedbackMessage && (
              <Alert variant="success">
                <AlertText className="text-xs">{feedbackMessage}</AlertText>
              </Alert>
            )}

            {/* Outlet Info Card */}
            <Card>
              <VStack space="xs">
                {(() => {
                  const halalColors = getHalalBadgeColors(merchant.halal_status, colors);
                  return (
                    <HStack className="items-center justify-between">
                      <Badge
                        className="px-2.5 py-0.5"
                        style={{ backgroundColor: halalColors.backgroundColor }}>
                        <BadgeText className="text-[11px]" style={{ color: halalColors.textColor }}>
                          {getHalalBadgeLabel(merchant.halal_status)}
                        </BadgeText>
                      </Badge>

                      <HStack space="xs" className="items-center">
                        <Ionicons name="star" size={14} color={colors.accent} />
                        <Text size="xs" bold className="text-foreground">
                          {merchant.reputation_score.toFixed(1)}
                          {(merchant.rating_count ?? 0) > 0 ? ` (${merchant.rating_count})` : ''}
                        </Text>
                        {merchant.distance_km !== undefined && (
                          <Text size="xs" className="text-muted-foreground">
                            · {merchant.distance_km.toFixed(1)} km
                          </Text>
                        )}
                      </HStack>
                    </HStack>
                  );
                })()}

                <Heading size="lg" className="text-foreground pt-1">
                  {merchant.store_name}
                </Heading>
                {merchant.address && (
                  <Text size="xs" className="text-muted-foreground leading-4">
                    {merchant.address}
                  </Text>
                )}
                {merchant.halal_cert_number && (
                  <Text size="xs" className="text-muted-foreground">
                    Sertifikat Halal: {merchant.halal_cert_number}
                  </Text>
                )}
              </VStack>
            </Card>

            {/* Availability Filter */}
            <HStack space="sm">
              {(
                [
                  { id: 'all', label: `Semua (${boxes.length})` },
                  { id: 'available', label: 'Stok Tersedia' },
                ] as const
              ).map((tab) => {
                const active = availabilityFilter === tab.id;
                return (
                  <Button
                    key={tab.id}
                    accessibilityState={{ selected: active }}
                    onPress={() => setAvailabilityFilter(tab.id)}
                    size="sm"
                    variant={active ? 'default' : 'outline'}>
                    <ButtonText size="sm">{tab.label}</ButtonText>
                  </Button>
                );
              })}
            </HStack>

            {/* Surprise Boxes List */}
            {visibleBoxes.length === 0 ? (
              <Card className="p-6 items-center">
                <VStack space="xs" className="items-center">
                  <Text size="sm" bold className="text-foreground">
                    Tidak ada paket pada filter ini
                  </Text>
                  <Text size="xs" className="text-muted-foreground text-center">
                    Stok paket outlet sedang habis atau belum tersedia hari ini.
                  </Text>
                </VStack>
              </Card>
            ) : (
              <VStack space="sm">
                {visibleBoxes.map((box) => {
                  const soldOut = box.stock_available <= 0;
                  const isScheduleClosed = box.is_order_open_now === false;
                  const cannotOrder = soldOut || isScheduleClosed;
                  const discountPercent = getDiscountPercent(
                    box.original_price,
                    box.discount_price,
                  );
                  const edibilityMeta = getEdibilityMeta(
                    box.edibility_status,
                    box.quality_score,
                    colors,
                  );
                  const sampleUri = resolveApiMediaUrl(box.sample_photo_url);

                  return (
                    <Card key={box.id} size="sm" className={cannotOrder ? 'bg-muted opacity-70' : ''}>
                      <VStack space="sm">
                        <HStack space="md" className="items-start">
                          <VStack space="xs" className="flex-1 min-w-0">
                            <HStack space="xs" className="flex-wrap items-center">
                              <Badge
                                variant={soldOut ? 'destructive' : 'success'}
                                className="px-2 py-0.5">
                                <BadgeText className="text-[11px]">
                                  {soldOut ? 'Habis' : `Tersisa ${box.stock_available}`}
                                </BadgeText>
                              </Badge>
                              <Badge
                                className="px-2 py-0.5"
                                style={{ backgroundColor: edibilityMeta.backgroundColor }}>
                                <BadgeText
                                  className="text-[11px]"
                                  style={{ color: edibilityMeta.textColor }}>
                                  {edibilityMeta.shortLabel}
                                </BadgeText>
                              </Badge>
                              {(box.rating_count ?? 0) > 0 && typeof box.rating_avg === 'number' && (
                                <Badge variant="muted" className="px-2 py-0.5">
                                  <BadgeText className="text-[11px]">
                                    ★ {box.rating_avg.toFixed(1)} ({box.rating_count})
                                  </BadgeText>
                                </Badge>
                              )}
                            </HStack>

                            <Heading
                              size="sm"
                              className={cannotOrder ? 'text-muted-foreground' : 'text-foreground'}>
                              {box.title}
                            </Heading>

                            {box.description && (
                              <Text size="xs" className="text-muted-foreground" numberOfLines={2}>
                                {box.description}
                              </Text>
                            )}

                            {box.storage_condition_label && (
                              <Text size="xs" className="text-muted-foreground" numberOfLines={1}>
                                Simpan: {box.storage_condition_label}
                              </Text>
                            )}

                            {box.order_schedule_label && (
                              <Text
                                size="xs"
                                bold={isScheduleClosed}
                                className={
                                  isScheduleClosed ? 'text-destructive' : 'text-muted-foreground'
                                }
                                numberOfLines={1}>
                                Jadwal: {box.order_schedule_label}
                              </Text>
                            )}

                            <HStack space="xs" className="items-center pt-1">
                              <Text
                                size="md"
                                bold
                                className={
                                  cannotOrder
                                    ? 'text-muted-foreground'
                                    : 'text-primary dark:text-primary-strong'
                                }>
                                {formatRupiah(box.discount_price)}
                              </Text>
                              <Text size="xs" strikeThrough className="text-muted-foreground">
                                {formatRupiah(box.original_price)}
                              </Text>
                              <Badge variant="warning" className="px-1.5 py-0.5">
                                <BadgeText className="text-[10px]">-{discountPercent}%</BadgeText>
                              </Badge>
                            </HStack>
                          </VStack>

                          <VStack space="xs" className="items-end">
                            <Box className="h-[78px] w-[78px] rounded-xl overflow-hidden border border-border bg-muted items-center justify-center">
                              {sampleUri ? (
                                <Image
                                  source={{ uri: sampleUri }}
                                  style={{ width: 78, height: 78, opacity: cannotOrder ? 0.45 : 1 }}
                                  contentFit="cover"
                                  accessibilityLabel={`Foto sampel ${box.title}`}
                                />
                              ) : (
                                <Image
                                  source={require('../../../assets/images/brand-logo.png')}
                                  style={{ width: 42, height: 42, opacity: cannotOrder ? 0.45 : 1 }}
                                  contentFit="contain"
                                />
                              )}
                            </Box>

                            <Button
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
                              size="sm"
                              variant={cannotOrder ? 'outline' : 'default'}>
                              <ButtonText size="sm">
                                {soldOut ? 'Habis' : isScheduleClosed ? 'Tutup' : '+ Tambah'}
                              </ButtonText>
                            </Button>
                          </VStack>
                        </HStack>

                        {edibilityMeta.isInedible && (
                          <>
                            <Divider />
                            <Alert variant="warning" className="py-2 px-3">
                              <Ionicons name="leaf-outline" size={14} color={colors.accent} />
                              <AlertText className="text-xs">
                                Khusus pakan ternak / kompos — tidak layak konsumsi manusia.
                              </AlertText>
                            </Alert>
                          </>
                        )}
                      </VStack>
                    </Card>
                  );
                })}
              </VStack>
            )}
          </VStack>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
