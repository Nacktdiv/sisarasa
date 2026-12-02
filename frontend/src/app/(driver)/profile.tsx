import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FeedbackSectionCard } from '@/components/feedback-section-card';
import { Colors, Radius, Spacing } from '@/constants/theme';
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
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: colors.text }]}>Akun Kurir SisaRasa</Text>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}>
          <Text style={[styles.name, { color: colors.text }]}>{user?.name ?? 'Kurir'}</Text>
          <Text style={[styles.meta, { color: colors.textSecondary }]}>
            {user?.email ?? ''} · {user?.phone ?? '-'}
          </Text>

          <View style={styles.statsRow}>
            <View style={[styles.statBox, { backgroundColor: colors.secondaryMuted }]}>
              <Text style={[styles.statValue, { color: colors.onSecondaryMuted }]}>
                {completed.length}
              </Text>
              <Text style={[styles.statLabel, { color: colors.onSecondaryMuted }]}>
                Antaran Selesai
              </Text>
            </View>
            <View style={[styles.statBox, { backgroundColor: colors.backgroundContainer }]}>
              <Text style={[styles.statValue, { color: colors.primary }]}>
                {formatRupiah(totalFeeEarned)}
              </Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Total Ongkir</Text>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            disabled={signingOut}
            onPress={() => void handleSignOut()}
            style={[styles.logoutBtn, { backgroundColor: colors.dangerMuted }]}>
            <Text style={[styles.logoutText, { color: colors.danger }]}>
              {signingOut ? 'Keluar...' : 'Keluar Akun Kurir'}
            </Text>
          </Pressable>
        </View>

        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Riwayat Pengantaran Selesai
        </Text>
        {completed.length === 0 ? (
          <View
            style={[
              styles.card,
              { backgroundColor: colors.backgroundElement, borderColor: colors.border },
            ]}>
            <Text style={[styles.meta, { color: colors.textSecondary }]}>
              Belum ada pengantaran yang diselesaikan hari ini.
            </Text>
          </View>
        ) : (
          completed.map((item) => (
            <View
              key={item.id}
              style={[
                styles.card,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              ]}>
              <View style={styles.rowBetween}>
                <Text style={[styles.itemTitle, { color: colors.text }]}>{item.qr_token}</Text>
                <Text style={[styles.fee, { color: colors.secondary }]}>
                  +{formatRupiah(item.delivery_fee)}
                </Text>
              </View>
              <Text style={[styles.meta, { color: colors.textSecondary }]}>
                {item.box?.merchant?.store_name} → {item.delivery_address}
              </Text>
              <Text style={[styles.meta, { color: colors.muted }]}>
                Selesai: {formatDateTimeId(item.picked_up_at)}
              </Text>
            </View>
          ))
        )}

        <FeedbackSectionCard authenticated={Boolean(user)} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three },
  title: { fontSize: 22, fontWeight: '800' },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  card: {
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
    gap: Spacing.two,
  },
  name: { fontSize: 19, fontWeight: '800' },
  meta: { fontSize: 13 },
  statsRow: { flexDirection: 'row', gap: Spacing.two, marginTop: 4 },
  statBox: { flex: 1, padding: 12, borderRadius: Radius.md, gap: 2 },
  statValue: { fontSize: 17, fontWeight: '800' },
  statLabel: { fontSize: 12, fontWeight: '600' },
  logoutBtn: {
    minHeight: 46,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  logoutText: { fontSize: 14, fontWeight: '700' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  itemTitle: { fontSize: 14, fontWeight: '700' },
  fee: { fontSize: 14, fontWeight: '800' },
});
