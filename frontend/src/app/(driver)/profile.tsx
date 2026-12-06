import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useColorScheme } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';

import { FeedbackSectionCard } from '@/components/feedback-section-card';
import { Box } from '@/components/ui/box';
import { Divider } from '@/components/ui/divider';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { Pressable } from '@/components/ui/pressable';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { formatDateTimeId, formatRupiah } from '@/lib/format';
import { fetchDriverActiveOrders } from '@/services/api';
import type { Order } from '@/types/sisarasa';

export default function DriverProfileScreen() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const reducedMotion = useReducedMotion();
  const { user, signOut } = useAuth();

  const [history, setHistory] = useState<Order[]>([]);
  const [signingOut, setSigningOut] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void fetchDriverActiveOrders()
        .then((res) => setHistory(res.data))
        .catch(() => {});
    }, []),
  );

  const completed = history.filter((o) => o.delivery_status === 'delivered');
  const totalFeeEarned = completed.reduce((sum, o) => sum + (o.delivery_fee || 0), 0);

  const handleSignOut = async () => {
    if (signingOut) {
      return;
    }
    setSigningOut(true);
    try {
      await signOut();
      router.replace('/(tabs)');
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 36 }}>
        <VStack className="gap-7">
          {/* Unboxed Driver Identity Header */}
          <HStack className="items-center gap-4 pt-2">
            <Box className="h-16 w-16 items-center justify-center rounded-full bg-muted">
              <Ionicons name="bicycle-outline" size={28} color={colors.primary} />
            </Box>

            <VStack className="min-w-0 flex-1 gap-0.5">
              <Heading size="xl" className="text-foreground" numberOfLines={1}>
                {user?.name ?? 'Kurir'}
              </Heading>
              <Text size="xs" className="text-muted-foreground" numberOfLines={1}>
                {[user?.email, user?.phone].filter(Boolean).join(' · ') || 'Akun Kurir'}
              </Text>
            </VStack>
          </HStack>

          {/* Asymmetric Tonal Summary */}
          <HStack className="gap-2.5">
            <VStack className="flex-1 gap-0.5 rounded-2xl bg-secondary-muted/85 px-4 py-3.5">
              <Text size="xs" className="text-secondary-muted-foreground">
                Antaran Selesai
              </Text>
              <Text size="lg" bold className="text-secondary-muted-foreground">
                {completed.length}
              </Text>
            </VStack>

            <VStack className="flex-1 gap-0.5 rounded-2xl bg-muted px-4 py-3.5">
              <Text size="xs" className="text-muted-foreground">
                Total Ongkir
              </Text>
              <Text size="lg" bold className="text-foreground">
                {formatRupiah(totalFeeEarned)}
              </Text>
            </VStack>
          </HStack>

          {/* Borderless Delivery History */}
          <VStack className="gap-3">
            <Heading size="md" className="px-1 text-foreground">
              Riwayat Pengantaran
            </Heading>

            {completed.length === 0 ? (
              <HStack className="items-center gap-3 rounded-2xl bg-muted px-4 py-3.5">
                <Ionicons name="time-outline" size={18} color={colors.muted} />
                <Text size="xs" className="flex-1 text-muted-foreground">
                  Belum ada pengantaran yang diselesaikan hari ini.
                </Text>
              </HStack>
            ) : (
              <VStack className="gap-3 px-1">
                {completed.map((item, idx) => (
                  <VStack key={item.id} className="gap-1.5">
                    {idx > 0 && <Divider className="mb-1.5" />}
                    <HStack className="items-center justify-between gap-2">
                      <Text size="sm" bold className="text-foreground">
                        {item.qr_token}
                      </Text>
                      <Text size="sm" bold className="text-secondary">
                        +{formatRupiah(item.delivery_fee)}
                      </Text>
                    </HStack>
                    <Text size="xs" className="text-muted-foreground">
                      {item.box?.merchant?.store_name} → {item.delivery_address}
                    </Text>
                    <Text size="xs" className="text-muted-foreground">
                      Selesai: {formatDateTimeId(item.picked_up_at)}
                    </Text>
                  </VStack>
                ))}
              </VStack>
            )}
          </VStack>

          {/* Borderless Actions */}
          <VStack className="gap-1">
            <Pressable
              accessibilityRole="button"
              onPress={() => setShowFeedback((prev) => !prev)}
              className="min-h-[54px] flex-row items-center gap-3.5 rounded-2xl px-2 py-2.5 active:bg-muted/80">
              <Box className="h-10 w-10 items-center justify-center rounded-full bg-muted">
                <Ionicons name="chatbubble-ellipses-outline" size={19} color={colors.secondary} />
              </Box>
              <VStack className="min-w-0 flex-1 gap-0.5">
                <Text size="sm" bold className="text-foreground">
                  Bantuan &amp; Laporan Admin
                </Text>
                <Text size="xs" className="text-muted-foreground">
                  Kirim kendala pengantaran atau saran
                </Text>
              </VStack>
              <Ionicons
                name={showFeedback ? 'chevron-up' : 'chevron-down'}
                size={17}
                color={colors.muted}
              />
            </Pressable>

            {showFeedback && (
              <Animated.View
                entering={reducedMotion ? undefined : FadeIn.duration(180)}
                className="pt-2">
                <FeedbackSectionCard authenticated={Boolean(user)} />
              </Animated.View>
            )}

            <Pressable
              accessibilityRole="button"
              disabled={signingOut}
              onPress={() => void handleSignOut()}
              className="mt-2 min-h-[54px] flex-row items-center gap-3.5 rounded-2xl px-2 py-2.5 active:bg-muted/80">
              <Box className="h-10 w-10 items-center justify-center rounded-full bg-destructive-muted">
                <Ionicons name="log-out-outline" size={19} color={colors.danger} />
              </Box>
              <Text size="sm" bold className="text-destructive">
                {signingOut ? 'Keluar...' : 'Keluar Akun Kurir'}
              </Text>
            </Pressable>
          </VStack>
        </VStack>
      </ScrollView>
    </SafeAreaView>
  );
}
