import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FeedbackSectionCard } from '@/components/feedback-section-card';
import { Badge, BadgeText } from '@/components/ui/badge';
import { Box } from '@/components/ui/box';
import { Button, ButtonSpinner, ButtonText } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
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
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
        <Heading size="xl" className="text-foreground">
          Akun Kurir SisaRasa
        </Heading>

        <Card className="p-4 gap-3">
          <VStack className="gap-1">
            <Heading size="lg" className="text-foreground">
              {user?.name ?? 'Kurir'}
            </Heading>
            <Text size="xs" className="text-muted-foreground">
              {user?.email ?? ''} · {user?.phone ?? '-'}
            </Text>
          </VStack>

          <HStack space="sm">
            <Box className="flex-1 rounded-xl bg-secondary-muted p-3 gap-0.5">
              <Text size="md" bold className="text-secondary-muted-foreground">
                {completed.length}
              </Text>
              <Text size="xs" bold className="text-secondary-muted-foreground">
                Antaran Selesai
              </Text>
            </Box>
            <Box className="flex-1 rounded-xl bg-muted p-3 gap-0.5">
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
        </Card>

        <Heading size="md" className="text-foreground">
          Riwayat Pengantaran Selesai
        </Heading>

        {completed.length === 0 ? (
          <Card className="p-4">
            <Text size="xs" className="text-muted-foreground">
              Belum ada pengantaran yang diselesaikan hari ini.
            </Text>
          </Card>
        ) : (
          <VStack space="sm">
            {completed.map((item) => (
              <Card key={item.id} className="p-4 gap-1.5">
                <HStack className="items-center justify-between">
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
                <Text size="xs" className="text-muted-foreground opacity-80">
                  Selesai: {formatDateTimeId(item.picked_up_at)}
                </Text>
              </Card>
            ))}
          </VStack>
        )}

        <FeedbackSectionCard authenticated={Boolean(user)} />
      </ScrollView>
    </SafeAreaView>
  );
}
