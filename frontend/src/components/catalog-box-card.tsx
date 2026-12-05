import { Image } from 'expo-image';

import { Box } from '@/components/ui/box';
import { HStack } from '@/components/ui/hstack';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { formatRupiah, getDiscountPercent, getHalalBadgeLabel } from '@/lib/format';
import { resolveApiMediaUrl } from '@/services/api';
import type { Merchant, SurpriseBox } from '@/types/sisarasa';

interface CatalogBoxCardProps {
  box: SurpriseBox;
  merchant?: Merchant | null;
  onPress: () => void;
}

export function CatalogBoxCard({ box, merchant, onPress }: CatalogBoxCardProps) {
  const resolvedMerchant = merchant ?? box.merchant ?? null;
  const sampleUri = resolveApiMediaUrl(box.sample_photo_url);
  const isScheduleClosed = box.is_order_open_now === false;
  const isSoldOut = box.stock_available <= 0;
  const isDisabledCard = isScheduleClosed || isSoldOut;
  const discountPercent = getDiscountPercent(box.original_price, box.discount_price);

  const statusText = isSoldOut
    ? 'Habis'
    : isScheduleClosed
      ? 'Tutup sekarang'
      : box.stock_available <= 3
        ? `Hampir habis (${box.stock_available})`
        : `${box.stock_available} tersedia`;

  const statusClass =
    isSoldOut || isScheduleClosed
      ? 'text-destructive'
      : box.stock_available <= 3
        ? 'text-primary dark:text-primary-strong'
        : 'text-secondary';

  const boxRatingCount = box.rating_count ?? 0;
  const merchantRatingCount = resolvedMerchant?.rating_count ?? 0;

  let ratingText = 'Belum ada ulasan';
  if (boxRatingCount > 0 && typeof box.rating_avg === 'number') {
    ratingText = `★ ${box.rating_avg.toFixed(1)} (${boxRatingCount})`;
  } else if (merchantRatingCount > 0 && resolvedMerchant) {
    ratingText = `★ ${resolvedMerchant.reputation_score.toFixed(1)} (${merchantRatingCount})`;
  }

  const soldCount = box.sold_count ?? 0;
  const halalText = resolvedMerchant
    ? getHalalBadgeLabel(resolvedMerchant.halal_status, resolvedMerchant.halal_cert_number)
    : null;

  const bottomParts = [
    ratingText,
    soldCount > 0 ? `${soldCount} terjual` : halalText,
  ].filter(Boolean);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Lihat detail ${box.title}`}
      onPress={onPress}
      className={
        isDisabledCard
          ? 'w-[48.5%] overflow-hidden rounded-2xl border border-border/60 bg-muted opacity-70 active:opacity-60'
          : 'w-[48.5%] overflow-hidden rounded-2xl border border-border/70 bg-card active:opacity-85'
      }
      style={
        isDisabledCard
          ? undefined
          : {
              shadowColor: '#29211C',
              shadowOffset: { width: 0, height: 3 },
              shadowOpacity: 0.06,
              shadowRadius: 10,
              elevation: 2,
            }
      }>
      <Box className="relative h-28 w-full items-center justify-center overflow-hidden bg-muted">
        {sampleUri ? (
          <Image
            source={{ uri: sampleUri }}
            style={{
              width: '100%',
              height: 112,
              opacity: isDisabledCard ? 0.45 : 1,
            }}
            contentFit="cover"
            accessibilityLabel={`Foto ${box.title}`}
          />
        ) : (
          <Image
            source={require('../../assets/images/brand-logo.png')}
            style={{
              width: 48,
              height: 48,
              opacity: isDisabledCard ? 0.45 : 1,
            }}
            contentFit="contain"
          />
        )}

        {resolvedMerchant?.distance_km !== undefined && (
          <Box className="absolute right-2 bottom-2 rounded-full bg-card/90 px-2.5 py-0.5">
            <Text size="xs" bold className="text-[11px] text-foreground">
              {resolvedMerchant.distance_km.toFixed(1)} km
            </Text>
          </Box>
        )}
      </Box>

      <VStack className="gap-1.5 p-3">
        <Text size="xs" bold className={statusClass} numberOfLines={1}>
          {statusText}
        </Text>

        <Text
          size="sm"
          bold
          className={
            isDisabledCard
              ? 'min-h-[38px] text-muted-foreground'
              : 'min-h-[38px] text-foreground'
          }
          numberOfLines={2}>
          {box.title}
        </Text>

        <Text size="xs" className="text-[11px] text-muted-foreground" numberOfLines={1}>
          {box.order_schedule_label ?? 'Setiap Hari'}
        </Text>

        <HStack className="flex-wrap items-center gap-1.5 pt-0.5">
          {!isDisabledCard && discountPercent > 0 && (
            <Box className="rounded-full bg-destructive-muted px-2 py-0.5">
              <Text size="xs" bold className="text-[11px] text-destructive">
                {discountPercent}%
              </Text>
            </Box>
          )}
          <Text size="xs" strikeThrough className="text-muted-foreground">
            {Math.round(box.original_price).toLocaleString('id-ID')}
          </Text>
          <Text
            size="sm"
            bold
            className={
              isDisabledCard
                ? 'text-muted-foreground'
                : 'text-primary dark:text-primary-strong'
            }>
            {formatRupiah(box.discount_price)}
          </Text>
        </HStack>

        <Text size="xs" className="text-[11px] text-muted-foreground" numberOfLines={1}>
          {bottomParts.join(' · ')}
        </Text>
      </VStack>
    </Pressable>
  );
}
