import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useColorScheme } from 'react-native';

import { FeedbackSectionCard } from '@/components/feedback-section-card';
import { Badge, BadgeText } from '@/components/ui/badge';
import { Box } from '@/components/ui/box';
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
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <VStack space="md">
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

              <HStack space="sm">
                <Box className="flex-1 rounded-xl bg-secondary-muted p-3">
                  <Text size="md" bold className="text-secondary-muted-foreground">
                    {completed.length}
                  </Text>
                  <Text size="xs" bold className="text-secondary-muted-foreground">
                    Antaran Selesai
                  </Text>
                </Box>
                <Box className="flex-1 rounded-xl bg-muted p-3">
                  <Text size="md" bold className="text-primary dark:text-primary-strong">
                    {formatRupiah(totalFeeEarned)}
                  </Text>
                  <Text size="xs" bold className="text-muted-foreground">
                    Total Ongkir
                  </Text>
                </Box>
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

          <VStack space="sm">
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
                      <HStack className="items-center justify-between pt-1">
                        <Text size="sm" bold className="text-foreground">
                          {item.qr_token}
                        </Text>
                        <Badge variant="success">
                          <BadgeText>+{formatRupiah(item.delivery_fee)}</BadgeText>
                        </Badge>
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
