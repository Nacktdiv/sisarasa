import { Ionicons } from '@expo/vector-icons';
import { useColorScheme } from 'react-native';

import { Alert } from '@/components/ui/alert';
import { Button, ButtonText } from '@/components/ui/button';
import { HStack } from '@/components/ui/hstack';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { Colors } from '@/constants/theme';
import { useNetworkStatus } from '@/hooks/use-network-status';

interface OfflineBannerProps {
  onRetry?: () => void;
}

export function OfflineBanner({ onRetry }: OfflineBannerProps) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const { isOffline, retrying, checkConnection } = useNetworkStatus();

  if (!isOffline) {
    return null;
  }

  const handleRetry = async () => {
    const ok = await checkConnection();
    if (ok && onRetry) {
      onRetry();
    }
  };

  return (
    <Alert
      accessibilityRole="alert"
      variant="destructive"
      className="flex-col items-stretch gap-3 p-3.5">
      <HStack space="sm" className="items-center">
        <Ionicons name="cloud-offline-outline" size={20} color={colors.danger} />
        <VStack className="flex-1 gap-0.5">
          <Text size="sm" bold className="text-foreground">
            Koneksi ke server terputus
          </Text>
          <Text size="xs" className="text-muted-foreground">
            Periksa jaringan internet Anda lalu ketuk Coba Lagi.
          </Text>
        </VStack>
      </HStack>

      <Button
        accessibilityLabel="Coba sambungkan ulang ke server"
        disabled={retrying}
        onPress={() => void handleRetry()}
        size="default"
        variant="default"
        className="self-start">
        <ButtonText size="sm">{retrying ? 'Mengecek...' : 'Coba Lagi'}</ButtonText>
      </Button>
    </Alert>
  );
}
