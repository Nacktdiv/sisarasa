import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useColorScheme } from 'react-native';

import { FeedbackSectionCard } from '@/components/feedback-section-card';
import { Button, ButtonSpinner, ButtonText } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Divider } from '@/components/ui/divider';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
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
  const { user, signOut } = useAuth();

  const [history, setHistory] = useState<Order[]>([]);
  const [signingOut, setSigningOut] = useState(false);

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
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 96 }}>
        <VStack space="lg">
          <Heading size="xl" className="text-foreground">
            Akun Kurir
          </Heading>

          <Card className="p-4">
            <VStack space="md">
              <VStack space="xs">
                <Heading size="lg" className="text-foreground">
                  {user?.name ?? 'Kurir'}
                </Heading>
                <Text size="xs" className="text-muted-foreground">
                  {user?.email ?? ''} · {user?.phone ?? '-'}
                </Text>
              </VStack>

              <Divider />

              <HStack space="md">
                <VStack space="xs" className="flex-1">
                  <Text size="md" bold className="text-foreground">
                    {completed.length}
                  </Text>
                  <Text size="xs" className="text-muted-foreground">
                    Antaran Selesai
                  </Text>
                </VStack>
                <VStack space="xs" className="flex-1">
                  <Text size="md" bold className="text-foreground">
                    {formatRupiah(totalFeeEarned)}
                  </Text>
                  <Text size="xs" className="text-muted-foreground">
                    Total Ongkir
                  </Text>
                </VStack>
              </HStack>

              <Button
                disabled={signingOut}
                onPress={() => void handleSignOut()}
                size="lg"
                variant="destructive">
                {signingOut && <ButtonSpinner color={colors.onPrimary} />}
                <ButtonText>{signingOut ? 'Keluar...' : 'Keluar Akun Kurir'}</ButtonText>
              </Button>
            </VStack>
          </Card>

          <VStack space="md">
            <Heading size="md" className="text-foreground">
              Riwayat Pengantaran
            </Heading>

            {completed.length === 0 ? (
              <Card className="p-4">
                <Text size="xs" className="text-muted-foreground">
                  Belum ada pengantaran yang diselesaikan hari ini.
                </Text>
              </Card>
            ) : (
              <Card className="p-4">
                <VStack space="sm">
                  {completed.map((item, idx) => (
                    <VStack key={item.id} space="xs">
                      {idx > 0 && <Divider />}
                      <HStack className="items-center justify-between">
                        <Text size="sm" bold className="text-foreground">
                          {item.qr_token}
                        </Text>
                        <Text size="sm" bold className="text-foreground">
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
              </Card>
            )}
          </VStack>

          <FeedbackSectionCard authenticated={Boolean(user)} />
        </VStack>
      </ScrollView>
    </SafeAreaView>
  );
}
