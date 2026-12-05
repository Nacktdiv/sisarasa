import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  useColorScheme,
} from 'react-native';

import { Alert, AlertText } from '@/components/ui/alert';
import { Box } from '@/components/ui/box';
import { Button, ButtonSpinner, ButtonText } from '@/components/ui/button';
import {
  FormControl,
  FormControlLabel,
  FormControlLabelText,
} from '@/components/ui/form-control';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { Input, InputField } from '@/components/ui/input';
import { Pressable } from '@/components/ui/pressable';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Tabs, TabsIndicator, TabsList, TabsTrigger, TabsTriggerText } from '@/components/ui/tabs';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { Colors } from '@/constants/theme';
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
    <SafeAreaView className="flex-1 bg-background">
      <HStack className="items-center justify-between bg-background px-5 py-2.5">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => router.back()}
          className="h-10 w-10 items-center justify-center rounded-full bg-muted active:opacity-75">
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </Pressable>
        <Heading size="sm" className="text-foreground">
          {user ? 'Akun Food Hero' : mode === 'login' ? 'Masuk SisaRasa' : 'Daftar Food Hero'}
        </Heading>
        <Box className="w-[40px]" />
      </HStack>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 20 }}
          keyboardShouldPersistTaps="handled">
          <VStack className="gap-6">
            <VStack className="items-center gap-1">
              <Image
                source={require('../../assets/images/brand-logo.png')}
                style={{ width: 64, height: 64, borderRadius: 12 }}
                contentFit="contain"
                accessibilityLabel="Logo SisaRasa"
              />
              <Heading size="xl" className="text-primary dark:text-primary-strong">
                SisaRasa
              </Heading>
              <Text size="xs" className="text-muted-foreground text-center">
                Selamatkan pangan berlebih di Kota Kediri
              </Text>
            </VStack>

            {user ? (
              <VStack className="gap-5">
                <VStack className="gap-1">
                  <Heading size="lg" className="text-foreground">
                    {user.name}
                  </Heading>
                  <Text size="xs" className="text-muted-foreground">
                    {user.email || user.phone || 'Akun aktif'} · Role {user.role}
                  </Text>
                </VStack>

                <HStack className="gap-2.5">
                  <VStack className="flex-1 gap-0.5 rounded-2xl bg-secondary-muted/85 px-4 py-3">
                    <Text size="xs" className="text-secondary-muted-foreground">
                      CO2e Tercegah
                    </Text>
                    <Text size="md" bold className="text-secondary-muted-foreground">
                      {user.total_co2_saved.toFixed(2)} kg
                    </Text>
                  </VStack>
                  <VStack className="flex-1 gap-0.5 rounded-2xl bg-muted px-4 py-3">
                    <Text size="xs" className="text-muted-foreground">
                      Hemat {formatRupiah(user.total_money_saved)}
                    </Text>
                    <Text size="md" bold className="text-foreground">
                      {user.points_balance} pts
                    </Text>
                  </VStack>
                </HStack>

                <Button
                  disabled={submitting}
                  onPress={() => void handleSignOut()}
                  size="lg"
                  variant="destructive"
                  className="h-12 rounded-full">
                  {submitting && <ButtonSpinner color={colors.onPrimary} />}
                  <ButtonText>{submitting ? 'Memproses...' : 'Keluar dari Akun'}</ButtonText>
                </Button>
              </VStack>
            ) : (
              <Box
                className="rounded-2xl border border-border/75 bg-card p-5"
                style={{
                  shadowColor: '#29211C',
                  shadowOffset: { width: 0, height: 3 },
                  shadowOpacity: 0.06,
                  shadowRadius: 10,
                  elevation: 2,
                }}>
                <VStack className="gap-3.5">
                  <Tabs
                    value={mode}
                    onValueChange={(value: string) => {
                      setMode(value as 'login' | 'register');
                      setErrorMessage(null);
                    }}
                    variant="filled">
                    <TabsList stretch>
                      <TabsIndicator />
                      <TabsTrigger value="login" className="flex-1 min-h-[40px]">
                        <TabsTriggerText>Masuk</TabsTriggerText>
                      </TabsTrigger>
                      <TabsTrigger value="register" className="flex-1 min-h-[40px]">
                        <TabsTriggerText>Daftar Baru</TabsTriggerText>
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>

                  {mode === 'register' && (
                    <>
                      <FormControl isRequired>
                        <FormControlLabel>
                          <FormControlLabelText>Nama Lengkap</FormControlLabelText>
                        </FormControlLabel>
                        <Input>
                          <InputField
                            value={name}
                            onChangeText={setName}
                            placeholder="Nama Anda"
                            placeholderTextColor={colors.muted}
                            accessibilityLabel="Nama Lengkap"
                          />
                        </Input>
                      </FormControl>

                      <FormControl>
                        <FormControlLabel>
                          <FormControlLabelText>Nomor WhatsApp / HP (Opsional)</FormControlLabelText>
                        </FormControlLabel>
                        <Input>
                          <InputField
                            value={phone}
                            onChangeText={setPhone}
                            keyboardType="phone-pad"
                            placeholder="0812..."
                            placeholderTextColor={colors.muted}
                            accessibilityLabel="Nomor WhatsApp atau HP"
                          />
                        </Input>
                      </FormControl>
                    </>
                  )}

                  <FormControl isRequired>
                    <FormControlLabel>
                      <FormControlLabelText>Email</FormControlLabelText>
                    </FormControlLabel>
                    <Input>
                      <InputField
                        value={email}
                        onChangeText={setEmail}
                        autoCapitalize="none"
                        keyboardType="email-address"
                        placeholder="email@contoh.com"
                        placeholderTextColor={colors.muted}
                        accessibilityLabel="Email"
                      />
                    </Input>
                  </FormControl>

                  <FormControl isRequired>
                    <FormControlLabel>
                      <FormControlLabelText>Password</FormControlLabelText>
                    </FormControlLabel>
                    <Input>
                      <InputField
                        value={password}
                        onChangeText={setPassword}
                        secureTextEntry
                        placeholder="Minimal 8 karakter"
                        placeholderTextColor={colors.muted}
                        accessibilityLabel="Password"
                      />
                    </Input>
                  </FormControl>

                  {mode === 'register' && (
                    <FormControl isRequired>
                      <FormControlLabel>
                        <FormControlLabelText>Ulangi Password</FormControlLabelText>
                      </FormControlLabel>
                      <Input>
                        <InputField
                          value={passwordConfirmation}
                          onChangeText={setPasswordConfirmation}
                          secureTextEntry
                          placeholder="Ketik ulang password"
                          placeholderTextColor={colors.muted}
                          accessibilityLabel="Ulangi Password"
                        />
                      </Input>
                    </FormControl>
                  )}

                  {errorMessage && (
                    <Alert variant="destructive">
                      <AlertText className="text-xs">{errorMessage}</AlertText>
                    </Alert>
                  )}

                  <Button
                    disabled={submitting}
                    onPress={() => void handleSubmit()}
                    size="lg"
                    variant="default"
                    className="mt-1 h-12 rounded-full">
                    {submitting && <ButtonSpinner color={colors.onPrimary} />}
                    <ButtonText>
                      {mode === 'login' ? 'Masuk Sekarang' : 'Buat Akun Food Hero'}
                    </ButtonText>
                  </Button>
                </VStack>
              </Box>
            )}
          </VStack>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
