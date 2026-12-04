import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Share, useColorScheme } from 'react-native';

import { BoxDetailModal } from '@/components/box-detail-modal';
import { OfflineBanner } from '@/components/offline-banner';
import { Alert, AlertText } from '@/components/ui/alert';
import { Badge, BadgeText } from '@/components/ui/badge';
import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { Pressable } from '@/components/ui/pressable';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Spinner } from '@/components/ui/spinner';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import {
  formatRupiah,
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
  const [selectedBox, setSelectedBox] = useState<SurpriseBox | null>(null);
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
        className="items-center justify-between gap-3 border-b border-border bg-card px-5 py-2">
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

        <HStack className="gap-1">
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

      <Box className="px-5 pt-3">
        <OfflineBanner onRetry={() => void loadDetail()} />
      </Box>

      {loading ? (
        <VStack className="flex-1 items-center justify-center gap-3 p-4">
          <Spinner size="small" color={colors.primaryContainer} />
          <Text size="sm" className="text-muted-foreground">
            Memuat informasi outlet...
          </Text>
        </VStack>
      ) : errorMessage || !merchant ? (
        <VStack className="flex-1 items-center justify-center gap-3 p-4">
          <Text size="md" bold className="text-foreground text-center">
            {errorMessage || 'Outlet tidak tersedia'}
          </Text>
          <Button onPress={() => void loadDetail()} variant="default" size="default">
            <ButtonText size="sm">Coba Lagi</ButtonText>
          </Button>
        </VStack>
      ) : (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 16 }}>
          <VStack className="gap-6">
            {feedbackMessage && (
              <Alert variant="success">
                <AlertText className="text-xs">{feedbackMessage}</AlertText>
              </Alert>
            )}

            {/* Outlet Info Card */}
            <Card className="p-4">
              <VStack className="gap-1">
                {(() => {
                  const halalColors = getHalalBadgeColors(merchant.halal_status, colors);
                  return (
                    <HStack className="items-center justify-between">
                      <Badge
                        style={{ backgroundColor: halalColors.backgroundColor }}>
                        <BadgeText className="text-[11px]" style={{ color: halalColors.textColor }}>
                          {getHalalBadgeLabel(merchant.halal_status)}
                        </BadgeText>
                      </Badge>

                      <HStack className="items-center gap-1">
                        <Text size="xs" bold className="text-foreground">
                          ★ {merchant.reputation_score.toFixed(1)}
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

                <Heading size="lg" className="text-foreground">
                  {merchant.store_name}
                </Heading>
                {merchant.address && (
                  <Text size="xs" className="text-muted-foreground">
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
            <HStack className="gap-3">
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
              <Card className="items-center p-4">
                <VStack className="items-center gap-1">
                  <Text size="sm" bold className="text-foreground">
                    Tidak ada paket pada filter ini
                  </Text>
                  <Text size="xs" className="text-muted-foreground text-center">
                    Stok paket outlet sedang habis atau belum tersedia hari ini.
                  </Text>
                </VStack>
              </Card>
            ) : (
              <Box className="flex-row flex-wrap justify-between gap-y-3">
                {visibleBoxes.map((box) => {
                  const soldOut = box.stock_available <= 0;
                  const isScheduleClosed = box.is_order_open_now === false;
                  const cannotOrder = soldOut || isScheduleClosed;
                  const sampleUri = resolveApiMediaUrl(box.sample_photo_url);

                  return (
                    <Pressable
                      key={box.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Lihat detail ${box.title}`}
                      onPress={() => setSelectedBox(box)}
                      className="w-[48.5%]">
                      <Card
                        size="sm"
                        className={
                          cannotOrder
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
                                opacity: cannotOrder ? 0.45 : 1,
                              }}
                              contentFit="cover"
                              accessibilityLabel={`Foto sampel ${box.title}`}
                            />
                          ) : (
                            <Image
                              source={require('../../../assets/images/brand-logo.png')}
                              style={{
                                width: 52,
                                height: 52,
                                opacity: cannotOrder ? 0.45 : 1,
                              }}
                              contentFit="contain"
                            />
                          )}
                        </Box>

                        <Text
                          size="sm"
                          bold
                          className={
                            cannotOrder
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
                              cannotOrder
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
      )}

      <BoxDetailModal
        box={selectedBox}
        merchant={merchant}
        mode={mode === 'delivery' ? 'delivery' : 'pickup'}
        onClose={() => setSelectedBox(null)}
      />
    </SafeAreaView>
  );
}
