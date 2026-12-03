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
        contentContainerStyle={{ padding: 16 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primaryContainer}
          />
        }>
        <VStack space="md">
          <VStack space="xs">
            <Heading size="xl" className="text-foreground">
              Dampak Food Hero
            </Heading>
            <Text size="sm" className="text-muted-foreground leading-5">
              Setiap 1 Surprise Box setara ±0,5 kg pangan layak konsumsi dan ±1,25 kg CO2e tercegah.
            </Text>
          </VStack>

          <OfflineBanner onRetry={() => void refreshUser()} />

          {!loading && !user && (
            <Card className="bg-muted p-4">
              <VStack space="sm">
                <Text size="sm" className="text-foreground font-medium leading-5">
                  Masuk untuk melihat poin dan rekor penyelamatan CO2e akun Anda.
                </Text>
                <Button onPress={() => router.push('/login')} variant="default">
                  <ButtonText size="sm">Masuk Akun Food Hero</ButtonText>
                </Button>
              </VStack>
            </Card>
          )}

          <HStack space="sm">
            <Card className="flex-1 bg-secondary-muted p-4">
              <VStack space="xs">
                <Heading size="xl" className="text-secondary-muted-foreground">
                  {co2Saved.toFixed(2)} kg
                </Heading>
                <Text size="xs" bold className="text-secondary-muted-foreground">
                  Emisi CO2e Tercegah
                </Text>
              </VStack>
            </Card>

            <Card className="flex-1 p-4">
              <VStack space="xs">
                <Heading size="xl" className="text-primary dark:text-primary-strong">
                  {points}
                </Heading>
                <Text size="xs" bold className="text-muted-foreground">
                  Food Hero Points
                </Text>
              </VStack>
            </Card>
          </HStack>

          <Card className="p-4">
            <VStack space="xs">
              <Heading size="xl" className="text-accent-foreground">
                {formatRupiah(moneySaved)}
              </Heading>
              <Text size="xs" bold className="text-muted-foreground">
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
