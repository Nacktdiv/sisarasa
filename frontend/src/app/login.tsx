import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { formatRupiah } from '@/lib/format';
import { extractApiErrorMessage } from '@/services/api';

export default function LoginScreen() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const { user, signIn, signUp, signOut } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async () => {
    setErrorMessage(null);
    if (email.trim() === '' || password === '') {
      setErrorMessage('Email dan password wajib diisi.');
      return;
    }

    if (mode === 'register') {
      if (name.trim() === '') {
        setErrorMessage('Nama lengkap wajib diisi.');
        return;
      }
      if (password !== passwordConfirmation) {
        setErrorMessage('Konfirmasi password belum cocok.');
        return;
      }
    }

    setSubmitting(true);
    try {
      let signedUser = null;
      if (mode === 'login') {
        signedUser = await signIn(email.trim(), password);
      } else {
        signedUser = await signUp({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          password,
          password_confirmation: passwordConfirmation,
        });
      }
      if (signedUser?.role === 'driver') {
        router.replace('/(driver)');
      } else if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/(tabs)');
      }
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Gagal memproses autentikasi.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setSubmitting(true);
    try {
      await signOut();
      router.replace('/(tabs)');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.topBar, { borderBottomColor: colors.border }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => router.back()}
          style={[
            styles.backBtn,
            { backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}>
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </Pressable>
        <Text style={[styles.topTitle, { color: colors.text }]}>
          {user ? 'Akun Food Hero' : mode === 'login' ? 'Masuk SisaRasa' : 'Daftar Food Hero'}
        </Text>
        <View style={styles.backPlaceholder} />
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.brandHero}>
            <Image
              source={require('../../assets/images/brand-logo.png')}
              style={styles.brandLogo}
              contentFit="contain"
              accessibilityLabel="Logo SisaRasa"
            />
            <Text style={[styles.brandTitle, { color: colors.primary }]}>SisaRasa</Text>
            <Text style={[styles.brandSubtitle, { color: colors.textSecondary }]}>
              Selamatkan pangan berlebih di Kota Kediri
            </Text>
          </View>
          {user ? (
            <View
              style={[
                styles.card,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              ]}>
              <Text style={[styles.profileName, { color: colors.text }]}>{user.name}</Text>
              <Text style={[styles.profileMeta, { color: colors.textSecondary }]}>
                {user.email || user.phone || 'Akun aktif'} · Role {user.role}
              </Text>

              <View style={styles.statsRow}>
                <View style={[styles.statPill, { backgroundColor: colors.secondaryMuted }]}>
                  <Text style={[styles.statValue, { color: colors.onSecondaryMuted }]}>
                    {user.total_co2_saved.toFixed(2)} kg
                  </Text>
                  <Text style={[styles.statLabel, { color: colors.onSecondaryMuted }]}>
                    CO2e Tercegah
                  </Text>
                </View>
                <View style={[styles.statPill, { backgroundColor: colors.backgroundContainer }]}>
                  <Text style={[styles.statValue, { color: colors.primary }]}>
                    {user.points_balance} pts
                  </Text>
                  <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                    Hemat {formatRupiah(user.total_money_saved)}
                  </Text>
                </View>
              </View>

              <Pressable
                accessibilityRole="button"
                disabled={submitting}
                onPress={() => void handleSignOut()}
                style={[styles.logoutBtn, { backgroundColor: colors.dangerMuted }]}>
                <Text style={[styles.logoutText, { color: colors.danger }]}>
                  {submitting ? 'Memproses...' : 'Keluar dari Akun'}
                </Text>
              </Pressable>
            </View>
          ) : (
            <View
              style={[
                styles.card,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              ]}>
              <View style={[styles.modeSwitch, { backgroundColor: colors.backgroundContainer }]}>
                {(
                  [
                    { id: 'login', label: 'Masuk' },
                    { id: 'register', label: 'Daftar Baru' },
                  ] as const
                ).map((item) => {
                  const active = mode === item.id;
                  return (
                    <Pressable
                      key={item.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => {
                        setMode(item.id);
                        setErrorMessage(null);
                      }}
                      style={[
                        styles.modeBtn,
                        active && { backgroundColor: colors.backgroundElement },
                      ]}>
                      <Text
                        style={[
                          styles.modeLabel,
                          { color: active ? colors.primary : colors.textSecondary },
                        ]}>
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {mode === 'register' && (
                <>
                  <View style={styles.fieldGroup}>
                    <Text style={[styles.label, { color: colors.textSecondary }]}>Nama Lengkap</Text>
                    <TextInput
                      value={name}
                      onChangeText={setName}
                      placeholder="Nama Anda"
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
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={[styles.label, { color: colors.textSecondary }]}>
                      Nomor WhatsApp / HP (Opsional)
                    </Text>
                    <TextInput
                      value={phone}
                      onChangeText={setPhone}
                      keyboardType="phone-pad"
                      placeholder="0812..."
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
                  </View>
                </>
              )}

              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Email</Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  placeholder="email@contoh.com"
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
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Password</Text>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  placeholder="Minimal 8 karakter"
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
              </View>

              {mode === 'register' && (
                <View style={styles.fieldGroup}>
                  <Text style={[styles.label, { color: colors.textSecondary }]}>
                    Ulangi Password
                  </Text>
                  <TextInput
                    value={passwordConfirmation}
                    onChangeText={setPasswordConfirmation}
                    secureTextEntry
                    placeholder="Ketik ulang password"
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
                </View>
              )}

              {errorMessage && (
                <View style={[styles.errorBox, { backgroundColor: colors.dangerMuted }]}>
                  <Ionicons name="alert-circle" size={16} color={colors.danger} />
                  <Text style={[styles.errorText, { color: colors.danger }]}>{errorMessage}</Text>
                </View>
              )}

              <Pressable
                accessibilityRole="button"
                disabled={submitting}
                onPress={() => void handleSubmit()}
                style={[styles.submitBtn, { backgroundColor: colors.primaryContainer }]}>
                {submitting ? (
                  <ActivityIndicator size="small" color={colors.onPrimary} />
                ) : (
                  <Text style={[styles.submitText, { color: colors.onPrimary }]}>
                    {mode === 'login' ? 'Masuk Sekarang' : 'Buat Akun Food Hero'}
                  </Text>
                )}
              </Pressable>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backPlaceholder: {
    width: 44,
  },
  topTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  content: {
    padding: Spacing.three,
    gap: Spacing.three,
  },
  brandHero: {
    alignItems: 'center',
    gap: 6,
    paddingTop: Spacing.one,
  },
  brandLogo: {
    width: 68,
    height: 68,
    borderRadius: 34,
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  brandSubtitle: {
    fontSize: 13,
    textAlign: 'center',
  },
  card: {
    padding: Spacing.four,
    borderRadius: Radius.lg,
    borderWidth: 1,
    gap: Spacing.three,
  },
  modeSwitch: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: Radius.pill,
  },
  modeBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
  },
  input: {
    minHeight: 46,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 14,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: Radius.md,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  submitBtn: {
    minHeight: 48,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  submitText: {
    fontSize: 15,
    fontWeight: '700',
  },
  profileName: {
    fontSize: 20,
    fontWeight: '800',
  },
  profileMeta: {
    fontSize: 13,
  },
  statsRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  statPill: {
    flex: 1,
    padding: 12,
    borderRadius: Radius.md,
    gap: 2,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  logoutBtn: {
    minHeight: 48,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
