import { useCallback, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';

import { Alert, AlertText } from '@/components/ui/alert';
import { Badge, BadgeText } from '@/components/ui/badge';
import { Button, ButtonSpinner, ButtonText } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Divider } from '@/components/ui/divider';
import {
  FormControl,
  FormControlLabel,
  FormControlLabelText,
} from '@/components/ui/form-control';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { Input, InputField } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { Textarea, TextareaInput } from '@/components/ui/textarea';
import { VStack } from '@/components/ui/vstack';
import { Colors } from '@/constants/theme';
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
    <Card className="p-4">
      <VStack space="md">
        <VStack space="xs">
          <Heading size="md" className="text-foreground">
            Feedback &amp; Laporan ke Admin
          </Heading>
          <Text size="xs" className="text-muted-foreground leading-4">
            Laporkan kendala aplikasi, keluhan, atau saran perbaikan layanan.
          </Text>
        </VStack>

        <HStack space="xs" className="flex-wrap">
          {CATEGORY_OPTIONS.map((item) => {
            const active = category === item.id;
            return (
              <Button
                key={item.id}
                onPress={() => setCategory(item.id)}
                size="sm"
                variant={active ? 'default' : 'outline'}>
                <ButtonText size="sm">{item.label}</ButtonText>
              </Button>
            );
          })}
        </HStack>

        <FormControl isRequired>
          <FormControlLabel>
            <FormControlLabelText>Judul</FormControlLabelText>
          </FormControlLabel>
          <Input>
            <InputField
              value={subject}
              onChangeText={setSubject}
              maxLength={140}
              placeholder="Judul singkat kendala / masukan..."
              placeholderTextColor={colors.muted}
              accessibilityLabel="Judul singkat feedback"
            />
          </Input>
        </FormControl>

        <FormControl isRequired>
          <FormControlLabel>
            <FormControlLabelText>Detail Laporan</FormControlLabelText>
          </FormControlLabel>
          <Textarea size="md">
            <TextareaInput
              value={message}
              onChangeText={setMessage}
              maxLength={2000}
              numberOfLines={3}
              placeholder="Tulis detail laporan Anda untuk Admin..."
              placeholderTextColor={colors.muted}
              accessibilityLabel="Detail laporan feedback"
            />
          </Textarea>
        </FormControl>

        {errorMsg && (
          <Alert variant="destructive">
            <AlertText className="text-xs">{errorMsg}</AlertText>
          </Alert>
        )}
        {feedbackMsg && (
          <Alert variant="success">
            <AlertText className="text-xs">{feedbackMsg}</AlertText>
          </Alert>
        )}

        <Button disabled={submitting} onPress={() => void handleSubmit()} variant="default">
          {submitting && <ButtonSpinner color={colors.onPrimary} />}
          <ButtonText size="sm">
            {submitting ? 'Mengirim...' : 'Kirim ke Admin'}
          </ButtonText>
        </Button>

        {reports.length > 0 && (
          <VStack space="sm" className="pt-1">
            <Divider />
            <Text size="sm" bold className="text-foreground">
              Riwayat Laporan ({reports.length})
            </Text>
            {reports.slice(0, 3).map((report, index) => (
              <VStack key={report.id} space="xs">
                {index > 0 && <Divider />}
                <HStack space="sm" className="justify-between items-center pt-1">
                  <Text size="xs" bold className="flex-1 text-foreground" numberOfLines={1}>
                    {report.subject}
                  </Text>
                  <Badge variant="muted">
                    <BadgeText>{STATUS_LABELS[report.status] ?? report.status}</BadgeText>
                  </Badge>
                </HStack>
                {report.admin_note && (
                  <Text size="xs" className="text-secondary-muted-foreground font-semibold">
                    Balasan Admin: {report.admin_note}
                  </Text>
                )}
              </VStack>
            ))}
          </VStack>
        )}
      </VStack>
    </Card>
  );
}
