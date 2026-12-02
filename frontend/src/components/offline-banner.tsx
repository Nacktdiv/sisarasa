import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';

import { Colors, Radius, Spacing } from '@/constants/theme';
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
    <View
      accessibilityRole="alert"
      style={[
        styles.banner,
        {
          backgroundColor: colors.dangerMuted,
          borderColor: colors.border,
        },
      ]}>
      <View style={styles.textGroup}>
        <Ionicons name="cloud-offline-outline" size={20} color={colors.danger} />
        <View style={styles.copyStack}>
          <Text style={[styles.title, { color: colors.text }]}>
            Koneksi ke server terputus
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Periksa jaringan internet Anda lalu ketuk Coba Lagi.
          </Text>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        disabled={retrying}
        onPress={() => void handleRetry()}
        style={[
          styles.retryBtn,
          {
            backgroundColor: colors.primaryContainer,
            opacity: retrying ? 0.6 : 1,
          },
        ]}>
        <Text style={[styles.retryText, { color: colors.onPrimary }]}>
          {retrying ? 'Mengecek...' : 'Coba Lagi'}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: Spacing.two + 4,
    gap: Spacing.two,
  },
  textGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  copyStack: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 12,
    lineHeight: 16,
  },
  retryBtn: {
    minHeight: 44,
    borderRadius: Radius.pill,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  retryText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
