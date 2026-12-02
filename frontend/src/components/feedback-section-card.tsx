import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';

import { Colors, Radius, Spacing } from '@/constants/theme';
import {
  extractApiErrorMessage,
  fetchMyFeedbackReports,
  submitFeedbackReport,
} from '@/services/api';
import type { FeedbackCategory, FeedbackReport, FeedbackStatus } from '@/types/sisarasa';

interface FeedbackSectionCardProps {
  authenticated: boolean;
}

const CATEGORY_OPTIONS: { id: FeedbackCategory; label: string }[] = [
  { id: 'bug', label: 'Bug' },
  { id: 'complaint', label: 'Keluhan' },
  { id: 'suggestion', label: 'Saran' },
  { id: 'fraud_report', label: 'Kecurangan' },
];

const STATUS_LABELS: Record<FeedbackStatus, string> = {
  open: 'Menunggu Admin',
  in_review: 'Ditinjau',
  resolved: 'Selesai',
  dismissed: 'Ditutup',
};

export function FeedbackSectionCard({ authenticated }: FeedbackSectionCardProps) {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];

  const [category, setCategory] = useState<FeedbackCategory>('complaint');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reports, setReports] = useState<FeedbackReport[]>([]);

  const loadReports = useCallback(async () => {
    if (!authenticated) {
      setReports([]);
      return;
    }
    try {
      const items = await fetchMyFeedbackReports();
      setReports(items);
    } catch {
      // Non-critical list fetch; submission still works cleanly.
    }
  }, [authenticated]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const handleSubmit = async () => {
    if (!authenticated || submitting) {
      return;
    }
    if (subject.trim().length < 4 || message.trim().length < 10) {
      setErrorMsg('Isi judul minimal 4 karakter dan pesan minimal 10 karakter.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const created = await submitFeedbackReport({
        category,
        subject: subject.trim(),
        message: message.trim(),
      });
      setReports((prev) => [created, ...prev]);
      setSubject('');
      setMessage('');
      setFeedbackMsg('Laporan & feedback berhasil dikirim ke tim Admin SisaRasa.');
    } catch (error) {
      setErrorMsg(extractApiErrorMessage(error, 'Gagal mengirim feedback ke server.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (!authenticated) {
    return null;
  }

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.backgroundElement, borderColor: colors.border },
      ]}>
      <Text style={[styles.title, { color: colors.text }]}>
        Kirim Feedback &amp; Laporan ke Admin
      </Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        Laporkan kendala aplikasi, keluhan pengantaran, atau saran perbaikan layanan.
      </Text>

      <View style={styles.chipRow}>
        {CATEGORY_OPTIONS.map((item) => {
          const active = category === item.id;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              onPress={() => setCategory(item.id)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.primaryContainer : colors.backgroundContainer,
                  borderColor: active ? colors.primaryContainer : colors.border,
                },
              ]}>
              <Text
                style={[
                  styles.chipText,
                  { color: active ? colors.onPrimary : colors.text },
                ]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <TextInput
        value={subject}
        onChangeText={setSubject}
        maxLength={140}
        placeholder="Judul singkat kendala / masukan..."
        placeholderTextColor={colors.muted}
        style={[
          styles.input,
          {
            backgroundColor: colors.backgroundContainer,
            borderColor: colors.border,
            color: colors.text,
          },
        ]}
      />

      <TextInput
        value={message}
        onChangeText={setMessage}
        maxLength={2000}
        multiline
        numberOfLines={3}
        placeholder="Tulis detail laporan Anda untuk Admin..."
        placeholderTextColor={colors.muted}
        style={[
          styles.textArea,
          {
            backgroundColor: colors.backgroundContainer,
            borderColor: colors.border,
            color: colors.text,
          },
        ]}
      />

      {errorMsg && (
        <Text style={[styles.statusNotice, { color: colors.danger }]}>{errorMsg}</Text>
      )}
      {feedbackMsg && (
        <Text style={[styles.statusNotice, { color: colors.secondary }]}>{feedbackMsg}</Text>
      )}

      <Pressable
        accessibilityRole="button"
        disabled={submitting}
        onPress={() => void handleSubmit()}
        style={[
          styles.submitBtn,
          { backgroundColor: colors.primaryContainer, opacity: submitting ? 0.6 : 1 },
        ]}>
        {submitting ? (
          <ActivityIndicator size="small" color={colors.onPrimary} />
        ) : (
          <Text style={[styles.submitText, { color: colors.onPrimary }]}>
            Kirim ke Admin SisaRasa
          </Text>
        )}
      </Pressable>

      {reports.length > 0 && (
        <View style={[styles.historyBox, { borderTopColor: colors.border }]}>
          <Text style={[styles.historyHeading, { color: colors.text }]}>
            Riwayat Laporan Anda ({reports.length})
          </Text>
          {reports.slice(0, 3).map((report) => (
            <View
              key={report.id}
              style={[
                styles.historyItem,
                { backgroundColor: colors.backgroundContainer, borderColor: colors.border },
              ]}>
              <View style={styles.historyHeader}>
                <Text style={[styles.historySubject, { color: colors.text }]} numberOfLines={1}>
                  {report.subject}
                </Text>
                <Text style={[styles.historyStatus, { color: colors.primary }]}>
                  {STATUS_LABELS[report.status] ?? report.status}
                </Text>
              </View>
              {report.admin_note && (
                <Text style={[styles.adminNote, { color: colors.secondary }]}>
                  Balasan Admin: {report.admin_note}
                </Text>
              )}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
    gap: Spacing.two,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 12,
    lineHeight: 17,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  input: {
    minHeight: 44,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13,
  },
  textArea: {
    minHeight: 84,
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: 12,
    textAlignVertical: 'top',
    fontSize: 13,
  },
  statusNotice: {
    fontSize: 12,
    fontWeight: '600',
  },
  submitBtn: {
    minHeight: 46,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  submitText: {
    fontSize: 13,
    fontWeight: '700',
  },
  historyBox: {
    borderTopWidth: 1,
    paddingTop: Spacing.two,
    marginTop: 4,
    gap: 8,
  },
  historyHeading: {
    fontSize: 13,
    fontWeight: '700',
  },
  historyItem: {
    padding: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: 4,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  historySubject: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
  },
  historyStatus: {
    fontSize: 11,
    fontWeight: '700',
  },
  adminNote: {
    fontSize: 12,
    fontWeight: '600',
  },
});
