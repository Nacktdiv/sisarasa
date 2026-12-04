import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, useColorScheme } from 'react-native';

import { FeedbackSectionCard } from '@/components/feedback-section-card';
import { OfflineBanner } from '@/components/offline-banner';
import { Button, ButtonText } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { formatRupiah } from '@/lib/format';

export default function ImpactScreen() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const { user, loading, refreshUser } = useAuth();
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (user) {
        void refreshUser();
      }
    }, [user?.id, refreshUser]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshUser();
    setRefreshing(false);
  }, [refreshUser]);

  const co2Saved = user ? user.total_co2_saved : 0;
  const points = user ? user.points_balance : 0;
  const moneySaved = user ? user.total_money_saved : 0;

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 96 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primaryContainer}
          />
        }>
        <VStack className="gap-6">
          <VStack className="gap-1">
            <HStack className="items-center justify-between gap-3">
              <Heading size="xl" className="text-foreground flex-1">
                Dampak Food Hero
              </Heading>
              {user && (
                <Button onPress={() => router.push('/login')} size="sm" variant="outline">
                  <ButtonText size="sm">Akun</ButtonText>
                </Button>
              )}
            </HStack>
            <Text size="sm" className="text-muted-foreground">
              Setiap 1 Surprise Box setara ±0,5 kg pangan layak konsumsi dan ±1,25 kg CO2e tercegah.
            </Text>
          </VStack>

          <OfflineBanner onRetry={() => void refreshUser()} />

          {!loading && !user && (
            <Card className="p-4">
              <VStack className="gap-3">
                <Text size="sm" className="text-foreground font-medium leading-5">
                  Masuk untuk melihat poin dan rekor penyelamatan CO2e akun Anda.
                </Text>
                <Button onPress={() => router.push('/login')} variant="default">
                  <ButtonText size="sm">Masuk Akun Food Hero</ButtonText>
                </Button>
              </VStack>
            </Card>
          )}

          <HStack className="gap-3">
            <Card className="flex-1 p-4">
              <VStack className="gap-1">
                <Heading size="xl" className="text-secondary">
                  {co2Saved.toFixed(2)} kg
                </Heading>
                <Text size="xs" className="text-muted-foreground">
                  Emisi CO2e Tercegah
                </Text>
              </VStack>
            </Card>

            <Card className="flex-1 p-4">
              <VStack className="gap-1">
                <Heading size="xl" className="text-foreground">
                  {points}
                </Heading>
                <Text size="xs" className="text-muted-foreground">
                  Food Hero Points
                </Text>
              </VStack>
            </Card>
          </HStack>

          <Card className="p-4">
            <VStack className="gap-1">
              <Heading size="xl" className="text-primary dark:text-primary-strong">
                {formatRupiah(moneySaved)}
              </Heading>
              <Text size="xs" className="text-muted-foreground">
                Total Penghematan Belanja Pangan
              </Text>
            </VStack>
          </Card>

          <FeedbackSectionCard authenticated={Boolean(user)} />
        </VStack>
      </ScrollView>
    </SafeAreaView>
  );
}
