import { ScrollView, StyleSheet, Text, useColorScheme, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Radius, Spacing } from '@/constants/theme';

const SAMPLE_QR_TOKEN = 'SISARASA-ORDER-DEMO-0001';

export default function OrdersScreen() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: colors.text }]}>Tiket Self-Pickup</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Tunjukkan QR Code ini kepada kasir mitra saat mengambil Surprise Box. Tiket aktif otomatis tampil setelah integrasi checkout di Fase 2.
        </Text>

        <View
          style={[
            styles.ticketCard,
            { backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}>
          <View style={[styles.demoPill, { backgroundColor: colors.accentMuted }]}>
            <Text style={[styles.demoText, { color: colors.accent }]}>Pratinjau Tiket Demo</Text>
          </View>
          <Text style={[styles.storeName, { color: colors.secondary }]}>
            Roti Hangat Brawijaya
          </Text>
          <Text style={[styles.boxTitle, { color: colors.text }]}>
            Surprise Box Bakery Malam (Demo)
          </Text>

          <View style={[styles.qrWrapper, { borderColor: colors.border }]}>
            <QRCode value={SAMPLE_QR_TOKEN} size={180} />
          </View>

          <Text style={[styles.tokenText, { color: colors.muted }]}>
            {SAMPLE_QR_TOKEN}
          </Text>

          <View style={[styles.safetyBox, { backgroundColor: colors.backgroundContainer }]}>
            <Text style={[styles.safetyTitle, { color: colors.primary }]}>
              Digital Food Safety Timestamp
            </Text>
            <Text style={[styles.safetyDetail, { color: colors.text }]}>
              Dikemas: 19:30 WIB · Baik dikonsumsi sebelum: +12 jam
            </Text>
          </View>
        </View>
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
  ticketCard: {
    padding: Spacing.four,
    borderRadius: Radius.xl,
    borderWidth: 1,
    alignItems: 'center',
    gap: Spacing.two,
  },
  demoPill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  demoText: {
    fontSize: 11,
    fontWeight: '700',
  },
  storeName: {
    fontSize: 13,
    fontWeight: '700',
  },
  boxTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginBottom: Spacing.two,
    textAlign: 'center',
  },
  qrWrapper: {
    padding: Spacing.three,
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  tokenText: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: Spacing.one,
  },
  safetyBox: {
    width: '100%',
    padding: 12,
    borderRadius: Radius.md,
    marginTop: Spacing.two,
    gap: 4,
  },
  safetyTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  safetyDetail: {
    fontSize: 13,
  },
});
