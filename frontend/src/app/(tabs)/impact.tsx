import { Link, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FeedbackSectionCard } from '@/components/feedback-section-card';
import { OfflineBanner } from '@/components/offline-banner';
import { Colors, Radius, Spacing } from '@/constants/theme';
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
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primaryContainer}
          />
        }>
        <Text style={[styles.title, { color: colors.text }]}>Dampak Food Hero</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Setiap 1 Surprise Box yang diselamatkan setara dengan ±0,5 kg pangan layak konsumsi dan ±1,25 kg CO2e emisi tercegah.
        </Text>

        <OfflineBanner onRetry={() => void refreshUser()} />

        {!loading && !user && (
          <View
            style={[
              styles.authBanner,
              { backgroundColor: colors.backgroundContainer, borderColor: colors.border },
            ]}>
            <Text style={[styles.authBannerText, { color: colors.text }]}>
              Masuk untuk melihat poin, penghematan, dan rekor penyelamatan CO2e akun Anda.
            </Text>
            <Link href="/login" asChild>
              <Pressable
                accessibilityRole="button"
                style={StyleSheet.flatten([styles.authButton, { backgroundColor: colors.primaryContainer }])}>
                <Text style={[styles.authButtonText, { color: colors.onPrimary }]}>
                  Masuk Akun Food Hero
                </Text>
              </Pressable>
            </Link>
          </View>
        )}

        <View style={styles.grid}>
          <View
            style={[
              styles.statCard,
              { backgroundColor: colors.secondaryMuted, borderColor: colors.border },
            ]}>
            <Text style={[styles.statValue, { color: colors.onSecondaryMuted }]}>
              {co2Saved.toFixed(2)} kg
            </Text>
            <Text style={[styles.statLabel, { color: colors.onSecondaryMuted }]}>
              Emisi CO2e Tercegah
            </Text>
          </View>

          <View
            style={[
              styles.statCard,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}>
            <Text style={[styles.statValue, { color: colors.primary }]}>{points}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
              Food Hero Points
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.statCard,
            { backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}>
          <Text style={[styles.statValue, { color: colors.accent }]}>
            {formatRupiah(moneySaved)}
          </Text>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
            Total Penghematan Belanja Pangan
          </Text>
        </View>

        <FeedbackSectionCard authenticated={Boolean(user)} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: Spacing.three,
    gap: Spacing.three,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  authBanner: {
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
    gap: Spacing.two,
  },
  authBannerText: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '500',
  },
  authButton: {
    minHeight: 44,
    borderRadius: Radius.pill,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  authButtonText: {
    fontSize: 13,
    fontWeight: '700',
  },
  grid: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  statCard: {
    flex: 1,
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
    gap: 6,
  },
  statValue: {
    fontSize: 22,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
});
