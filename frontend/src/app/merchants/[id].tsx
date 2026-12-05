import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Linking, Share, useColorScheme } from 'react-native';

import { BoxDetailModal } from '@/components/box-detail-modal';
import { CatalogBoxCard } from '@/components/catalog-box-card';
import { OfflineBanner } from '@/components/offline-banner';
import { Alert, AlertText } from '@/components/ui/alert';
import { Badge, BadgeText } from '@/components/ui/badge';
import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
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
      {/* Unboxed Top Bar */}
      <HStack className="items-center justify-between gap-3 bg-background px-5 py-2.5">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => router.back()}
          className="h-10 w-10 items-center justify-center rounded-full bg-muted active:opacity-75">
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </Pressable>

        <Heading size="sm" className="flex-1 text-center text-foreground" isTruncated numberOfLines={1}>
          {merchant ? merchant.store_name : 'Detail Outlet'}
        </Heading>

        <HStack className="gap-2">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Bagikan outlet"
            onPress={() => void handleShare()}
            disabled={!merchant}
            className="h-10 w-10 items-center justify-center rounded-full bg-muted active:opacity-75">
            <Ionicons name="share-outline" size={18} color={colors.text} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={merchant?.is_bookmarked ? 'Hapus bookmark' : 'Simpan outlet'}
            onPress={() => void handleToggleBookmark()}
            disabled={!merchant || bookmarkBusy}
            className={
              merchant?.is_bookmarked
                ? 'h-10 w-10 items-center justify-center rounded-full bg-primary active:opacity-75'
                : 'h-10 w-10 items-center justify-center rounded-full bg-muted active:opacity-75'
            }>
            <Ionicons
              name={merchant?.is_bookmarked ? 'heart' : 'heart-outline'}
              size={18}
              color={merchant?.is_bookmarked ? colors.onPrimary : colors.text}
            />
          </Pressable>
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

            {/* Unboxed Outlet Info Header */}
            <VStack className="gap-2">
              {(() => {
                const halalColors = getHalalBadgeColors(merchant.halal_status, colors);
                const certDocumentUrl = resolveApiMediaUrl(merchant.halal_cert_document_url);
                const merchantRatingCount = merchant.rating_count ?? 0;

                return (
                  <>
                    <HStack className="items-center justify-between">
                      <Badge
                        className="rounded-full px-2.5 py-0.5"
                        style={{ backgroundColor: halalColors.backgroundColor }}>
                        <BadgeText className="text-[11px]" style={{ color: halalColors.textColor }}>
                          {getHalalBadgeLabel(merchant.halal_status, merchant.halal_cert_number)}
                        </BadgeText>
                      </Badge>

                      <HStack className="items-center gap-1">
                        <Text
                          size="xs"
                          bold={merchantRatingCount > 0}
                          className={
                            merchantRatingCount > 0
                              ? 'text-foreground'
                              : 'text-muted-foreground'
                          }>
                          {merchantRatingCount > 0
                            ? `★ ${merchant.reputation_score.toFixed(1)} (${merchantRatingCount})`
                            : 'Belum ada ulasan'}
                        </Text>
                        {merchant.distance_km !== undefined && (
                          <Text size="xs" className="text-muted-foreground">
                            · {merchant.distance_km.toFixed(1)} km
                          </Text>
                        )}
                      </HStack>
                    </HStack>

                    <Heading size="xl" className="text-foreground">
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
                    {certDocumentUrl && (
                      <Button
                        size="sm"
                        variant="link"
                        className="self-start px-0"
                        onPress={() => void Linking.openURL(certDocumentUrl).catch(() => {})}>
                        <ButtonText size="sm">Lihat Dokumen Sertifikat Halal</ButtonText>
                      </Button>
                    )}
                  </>
                );
              })()}
            </VStack>

            {/* Availability Filter Pills */}
            <HStack className="gap-2">
              {(
                [
                  { id: 'all', label: `Semua (${boxes.length})` },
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
                    className={
                      active
                        ? 'min-h-[36px] items-center justify-center rounded-full bg-primary px-4 active:opacity-80'
                        : 'min-h-[36px] items-center justify-center rounded-full bg-muted px-4 active:opacity-80'
                    }>
                    <Text
                      size="xs"
                      bold
                      className={active ? 'text-primary-foreground' : 'text-foreground'}>
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </HStack>

            {/* Surprise Boxes List */}
            {visibleBoxes.length === 0 ? (
              <VStack className="items-center gap-2 py-8">
                <Box className="h-12 w-12 items-center justify-center rounded-full bg-muted">
                  <Ionicons name="basket-outline" size={22} color={colors.muted} />
                </Box>
                <VStack className="items-center gap-1">
                  <Text size="sm" bold className="text-foreground">
                    Tidak ada paket pada filter ini
                  </Text>
                  <Text size="xs" className="text-muted-foreground text-center">
                    Stok paket outlet sedang habis atau belum tersedia hari ini.
                  </Text>
                </VStack>
              </VStack>
            ) : (
              <Box className="flex-row flex-wrap justify-between gap-y-3">
                {visibleBoxes.map((box) => (
                  <CatalogBoxCard
                    key={box.id}
                    box={box}
                    merchant={merchant}
                    onPress={() => setSelectedBox(box)}
                  />
                ))}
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
