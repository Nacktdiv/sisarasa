import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Linking, useColorScheme } from 'react-native';

import { Alert, AlertText } from '@/components/ui/alert';
import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Divider } from '@/components/ui/divider';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import {
  Modal,
  ModalBackdrop,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
} from '@/components/ui/modal';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import {
  formatDateTimeId,
  formatRupiah,
  getDiscountPercent,
  getEdibilityMeta,
  getHalalBadgeLabel,
} from '@/lib/format';
import { resolveApiMediaUrl } from '@/services/api';
import type { FulfillmentType, Merchant, SurpriseBox } from '@/types/sisarasa';

interface BoxDetailModalProps {
  box: SurpriseBox | null;
  merchant?: Merchant | null;
  mode: FulfillmentType;
  coords?: { lat: number; lng: number };
  showVisitStore?: boolean;
  onClose: () => void;
}

export function BoxDetailModal({
  box,
  merchant,
  mode,
  coords,
  showVisitStore = false,
  onClose,
}: BoxDetailModalProps) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const { user } = useAuth();

  const resolvedMerchant = merchant ?? box?.merchant ?? null;
  const sampleUri = box ? resolveApiMediaUrl(box.sample_photo_url) : null;
  const soldOut = Boolean(box && box.stock_available <= 0);
  const isScheduleClosed = box?.is_order_open_now === false;
  const cannotOrder = soldOut || isScheduleClosed;

  const discountPercent = box
    ? getDiscountPercent(box.original_price, box.discount_price)
    : 0;
  const edibilityMeta = box
    ? getEdibilityMeta(box.edibility_status, box.quality_score, colors)
    : null;
  const certDocumentUrl = resolveApiMediaUrl(resolvedMerchant?.halal_cert_document_url);

  const boxRatingCount = box?.rating_count ?? 0;
  const merchantRatingCount = resolvedMerchant?.rating_count ?? 0;
  const actualRatingLabel =
    boxRatingCount > 0 && typeof box?.rating_avg === 'number'
      ? `★ ${box.rating_avg.toFixed(1)} (${boxRatingCount} ulasan)`
      : merchantRatingCount > 0 && resolvedMerchant
        ? `★ ${resolvedMerchant.reputation_score.toFixed(1)} (${merchantRatingCount} ulasan outlet)`
        : 'Belum ada ulasan';

  const handleOrder = () => {
    if (!box || !resolvedMerchant || cannotOrder) {
      return;
    }
    onClose();
    if (!user) {
      router.push('/login');
      return;
    }
    router.push({
      pathname: '/checkout',
      params: {
        boxId: String(box.id),
        merchantId: String(resolvedMerchant.id),
        mode,
      },
    });
  };

  const handleVisitStore = () => {
    if (!resolvedMerchant) {
      return;
    }
    onClose();
    router.push({
      pathname: '/merchants/[id]',
      params: {
        id: String(resolvedMerchant.id),
        ...(coords ? { lat: String(coords.lat), lng: String(coords.lng) } : {}),
        mode,
      },
    });
  };

  return (
    <Modal isOpen={Boolean(box)} onClose={onClose} size="lg">
      <ModalBackdrop />
      <ModalContent className="rounded-2xl bg-card p-5">
        <ModalHeader>
          <Heading size="md" className="flex-1 text-foreground" numberOfLines={1}>
            Detail Produk
          </Heading>
          <ModalCloseButton
            accessibilityLabel="Tutup detail produk"
            className="h-9 w-9 items-center justify-center rounded-full bg-muted">
            <Ionicons name="close" size={18} color={colors.text} />
          </ModalCloseButton>
        </ModalHeader>

        {box && (
          <>
            <ModalBody scrollEnabled showsVerticalScrollIndicator={false} className="mt-3 mb-4">
              <VStack className="gap-3.5">
                <Box className="h-44 w-full items-center justify-center overflow-hidden rounded-2xl bg-muted">
                  {sampleUri ? (
                    <Image
                      source={{ uri: sampleUri }}
                      style={{ width: '100%', height: 176 }}
                      contentFit="cover"
                      accessibilityLabel={`Foto ${box.title}`}
                    />
                  ) : (
                    <Image
                      source={require('../../assets/images/brand-logo.png')}
                      style={{ width: 64, height: 64 }}
                      contentFit="contain"
                    />
                  )}
                </Box>

                <VStack className="gap-1">
                  <Heading size="lg" className="text-foreground">
                    {box.title}
                  </Heading>
                  <HStack className="items-baseline gap-2">
                    <Text size="lg" bold className="text-primary dark:text-primary-strong">
                      {formatRupiah(box.discount_price)}
                    </Text>
                    <Text size="xs" strikeThrough className="text-muted-foreground">
                      {formatRupiah(box.original_price)}
                    </Text>
                    {discountPercent > 0 && (
                      <Text size="xs" bold className="text-secondary">
                        Hemat {discountPercent}%
                      </Text>
                    )}
                  </HStack>
                </VStack>

                {resolvedMerchant && (
                  <HStack className="items-center justify-between gap-2">
                    <VStack className="flex-1 min-w-0 gap-0.5">
                      <Text size="sm" bold className="text-foreground" numberOfLines={1}>
                        {resolvedMerchant.store_name}
                      </Text>
                      <Text size="xs" className="text-muted-foreground" numberOfLines={1}>
                        {[
                          actualRatingLabel,
                          resolvedMerchant.distance_km !== undefined
                            ? `${resolvedMerchant.distance_km.toFixed(1)} km`
                            : null,
                          getHalalBadgeLabel(
                            resolvedMerchant.halal_status,
                            resolvedMerchant.halal_cert_number,
                          ),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </VStack>

                    {showVisitStore && (
                      <Pressable
                        accessibilityRole="button"
                        onPress={handleVisitStore}
                        className="min-h-[36px] items-center justify-center rounded-full bg-muted px-4 active:opacity-75">
                        <Text size="xs" bold className="text-foreground">
                          Lihat Toko
                        </Text>
                      </Pressable>
                    )}
                  </HStack>
                )}

                {box.description && (
                  <Text size="sm" className="text-muted-foreground">
                    {box.description}
                  </Text>
                )}

                <VStack className="gap-2 rounded-2xl bg-muted/75 p-3.5">
                  <HStack className="items-center justify-between">
                    <Text size="xs" className="text-muted-foreground">
                      Ketersediaan Stok
                    </Text>
                    <Text
                      size="xs"
                      bold
                      className={soldOut ? 'text-destructive' : 'text-secondary'}>
                      {soldOut ? 'Stok Habis' : `Tersisa ${box.stock_available} paket`}
                    </Text>
                  </HStack>

                  <HStack className="items-center justify-between">
                    <Text size="xs" className="text-muted-foreground">
                      Total Terjual
                    </Text>
                    <Text size="xs" bold className="text-foreground">
                      {box.sold_count ?? 0} paket
                    </Text>
                  </HStack>

                  {resolvedMerchant?.halal_cert_number && (
                    <HStack className="items-center justify-between gap-2">
                      <Text size="xs" className="text-muted-foreground">
                        Nomor Sertifikat Halal
                      </Text>
                      <Text size="xs" bold className="text-foreground" numberOfLines={1}>
                        {resolvedMerchant.halal_cert_number}
                      </Text>
                    </HStack>
                  )}

                  {certDocumentUrl && (
                    <HStack className="items-center justify-between">
                      <Text size="xs" className="text-muted-foreground">
                        Dokumen Sertifikat
                      </Text>
                      <Button
                        size="sm"
                        variant="link"
                        onPress={() => void Linking.openURL(certDocumentUrl).catch(() => {})}>
                        <ButtonText size="sm">Lihat Dokumen</ButtonText>
                      </Button>
                    </HStack>
                  )}

                  {edibilityMeta && (
                    <HStack className="items-center justify-between">
                      <Text size="xs" className="text-muted-foreground">
                        Kategori Kualitas
                      </Text>
                      <Text size="xs" bold className="text-foreground">
                        {edibilityMeta.shortLabel}
                      </Text>
                    </HStack>
                  )}

                  <HStack className="items-center justify-between">
                    <Text size="xs" className="text-muted-foreground">
                      Jadwal Pesan
                    </Text>
                    <Text
                      size="xs"
                      bold={isScheduleClosed}
                      className={isScheduleClosed ? 'text-destructive' : 'text-foreground'}>
                      {isScheduleClosed
                        ? `Tutup · ${box.order_schedule_label ?? 'di luar jam pesan'}`
                        : (box.order_schedule_label ?? 'Setiap Hari')}
                    </Text>
                  </HStack>

                  {(box.produced_at || box.packed_at) && (
                    <HStack className="items-center justify-between">
                      <Text size="xs" className="text-muted-foreground">
                        {box.produced_at ? 'Waktu Produksi' : 'Waktu Kemas'}
                      </Text>
                      <Text size="xs" className="text-foreground">
                        {formatDateTimeId(box.produced_at ?? box.packed_at ?? null)}
                      </Text>
                    </HStack>
                  )}

                  {box.storage_condition_label && (
                    <HStack className="items-center justify-between">
                      <Text size="xs" className="text-muted-foreground">
                        Penyimpanan
                      </Text>
                      <Text size="xs" className="text-foreground">
                        {box.storage_condition_label}
                      </Text>
                    </HStack>
                  )}

                  {box.best_before && (
                    <HStack className="items-center justify-between">
                      <Text size="xs" className="text-muted-foreground">
                        Baik Sebelum
                      </Text>
                      <Text size="xs" className="text-foreground">
                        {formatDateTimeId(box.best_before)}
                      </Text>
                    </HStack>
                  )}
                </VStack>

                {edibilityMeta?.isInedible && (
                  <Alert variant="warning">
                    <AlertText className="text-xs">
                      Khusus pakan ternak / kompos (tidak layak konsumsi manusia).
                    </AlertText>
                  </Alert>
                )}
              </VStack>
            </ModalBody>

            <ModalFooter>
              <Button
                className="h-12 w-full rounded-full"
                disabled={cannotOrder}
                onPress={handleOrder}
                variant={cannotOrder ? 'outline' : 'default'}>
                <ButtonText>
                  {soldOut
                    ? 'Stok Habis'
                    : isScheduleClosed
                      ? 'Di Luar Jam Pesan'
                      : `Pesan Sekarang · ${formatRupiah(box.discount_price)}`}
                </ButtonText>
              </Button>
            </ModalFooter>
          </>
        )}
      </ModalContent>
    </Modal>
  );
}
