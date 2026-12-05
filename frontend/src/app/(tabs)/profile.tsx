import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, useColorScheme } from 'react-native';
import Animated, { FadeIn, FadeInDown, useReducedMotion } from 'react-native-reanimated';

import { FeedbackSectionCard } from '@/components/feedback-section-card';
import { OfflineBanner } from '@/components/offline-banner';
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
import {
  Modal,
  ModalBackdrop,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
} from '@/components/ui/modal';
import { Pressable } from '@/components/ui/pressable';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { formatRupiah } from '@/lib/format';
import { extractApiErrorMessage, updateUserPassword } from '@/services/api';
import type { ProfileIconKey } from '@/types/sisarasa';

const AVATAR_ICON_OPTIONS: { key: ProfileIconKey; icon: keyof typeof Ionicons.glyphMap; label: string }[] = [
  { key: 'person', icon: 'person-outline', label: 'Profil' },
  { key: 'leaf', icon: 'leaf-outline', label: 'Hijau' },
  { key: 'cafe', icon: 'cafe-outline', label: 'Kafe' },
  { key: 'restaurant', icon: 'restaurant-outline', label: 'Kuliner' },
  { key: 'bag-handle', icon: 'bag-handle-outline', label: 'Belanja' },
  { key: 'bicycle', icon: 'bicycle-outline', label: 'Sepeda' },
];

function resolveAvatarIonicon(key?: string): keyof typeof Ionicons.glyphMap {
  const found = AVATAR_ICON_OPTIONS.find((item) => item.key === key);
  return found ? found.icon : 'person-outline';
}

interface ProfileActionRowProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  subtitle?: string;
  trailingIcon?: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  trailingColor?: string;
  iconBgClass?: string;
  labelClass?: string;
  disabled?: boolean;
  onPress: () => void;
}

function ProfileActionRow({
  icon,
  label,
  subtitle,
  trailingIcon = 'chevron-forward',
  iconColor,
  trailingColor,
  iconBgClass = 'bg-muted',
  labelClass = 'text-foreground',
  disabled = false,
  onPress,
}: ProfileActionRowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      className="min-h-[56px] flex-row items-center gap-3.5 rounded-2xl px-2 py-2.5 active:bg-muted/80">
      <Box className={`h-10 w-10 items-center justify-center rounded-full ${iconBgClass}`}>
        <Ionicons name={icon} size={19} color={iconColor} />
      </Box>

      <VStack className="min-w-0 flex-1 gap-0.5">
        <Text size="sm" bold className={labelClass}>
          {label}
        </Text>
        {subtitle ? (
          <Text size="xs" className="text-muted-foreground" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </VStack>

      {trailingColor ? (
        <Ionicons name={trailingIcon} size={17} color={trailingColor} />
      ) : null}
    </Pressable>
  );
}

export default function ProfileScreen() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const reducedMotion = useReducedMotion();
  const { user, loading, refreshUser, updateProfile, signOut } = useAuth();

  const [refreshing, setRefreshing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);

  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editIcon, setEditIcon] = useState<ProfileIconKey>('person');
  const [profileError, setProfileError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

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

  const openEditProfile = () => {
    if (!user) {
      return;
    }
    setEditName(user.name);
    setEditPhone(user.phone ?? '');
    const matched = AVATAR_ICON_OPTIONS.find((item) => item.key === user.avatar_icon);
    setEditIcon(matched ? matched.key : 'person');
    setProfileError(null);
    setEditProfileOpen(true);
  };

  const handleSaveProfile = async () => {
    const trimmedName = editName.trim();
    if (trimmedName.length < 2) {
      setProfileError('Nama lengkap minimal 2 karakter.');
      return;
    }

    setSavingProfile(true);
    setProfileError(null);
    try {
      await updateProfile({
        name: trimmedName,
        phone: editPhone.trim(),
        avatar_icon: editIcon,
      });
      setEditProfileOpen(false);
      setStatusMessage('Profil berhasil diperbarui.');
    } catch (error) {
      setProfileError(extractApiErrorMessage(error, 'Gagal memperbarui profil.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const openChangePassword = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordError(null);
    setPasswordOpen(true);
  };

  const handleSavePassword = async () => {
    if (!currentPassword) {
      setPasswordError('Masukkan password saat ini.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('Password baru minimal 8 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Konfirmasi password baru tidak cocok.');
      return;
    }

    setSavingPassword(true);
    setPasswordError(null);
    try {
      const msg = await updateUserPassword({
        current_password: currentPassword,
        password: newPassword,
        password_confirmation: confirmPassword,
      });
      setPasswordOpen(false);
      setStatusMessage(msg || 'Password berhasil diperbarui.');
    } catch (error) {
      setPasswordError(extractApiErrorMessage(error, 'Gagal memperbarui password.'));
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSignOut = async () => {
    if (signingOut) {
      return;
    }
    setSigningOut(true);
    try {
      await signOut();
      setStatusMessage(null);
      setShowFeedback(false);
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 36 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primaryContainer}
          />
        }>
        <VStack className="gap-7">
          <OfflineBanner onRetry={() => void refreshUser()} />

          {statusMessage && (
            <Alert variant="success">
              <AlertText className="text-xs">{statusMessage}</AlertText>
            </Alert>
          )}

          {!loading && !user ? (
            <Animated.View entering={reducedMotion ? undefined : FadeInDown.duration(220)}>
              <VStack className="gap-6 pt-4">
                <HStack className="items-center gap-4">
                  <Image
                    source={require('../../../assets/images/brand-logo.png')}
                    style={{ width: 72, height: 72, borderRadius: 14 }}
                    contentFit="contain"
                    accessibilityLabel="Logo SisaRasa"
                  />

                  <VStack className="min-w-0 flex-1 gap-1">
                    <Heading size="xl" className="text-foreground">
                      Masuk ke Akun SisaRasa
                    </Heading>
                    <Text size="xs" className="text-muted-foreground">
                      Selamatkan pangan berlebih di sekitar Anda.
                    </Text>
                  </VStack>
                </HStack>

                <VStack className="gap-2.5">
                  <HStack className="items-center gap-3.5 rounded-2xl bg-secondary-muted/85 px-4 py-3.5">
                    <Box className="h-10 w-10 items-center justify-center rounded-full bg-card/85">
                      <Ionicons name="leaf-outline" size={19} color={colors.secondary} />
                    </Box>
                    <VStack className="min-w-0 flex-1 gap-0.5">
                      <Text size="sm" bold className="text-secondary-muted-foreground">
                        Pantau Dampak Pangan
                      </Text>
                      <Text size="xs" className="text-secondary-muted-foreground">
                        Catat CO2e tercegah, total hemat, dan poin Anda.
                      </Text>
                    </VStack>
                  </HStack>

                  <HStack className="items-center gap-3.5 rounded-2xl bg-muted px-4 py-3.5">
                    <Box className="h-10 w-10 items-center justify-center rounded-full bg-card">
                      <Ionicons name="receipt-outline" size={19} color={colors.primary} />
                    </Box>
                    <VStack className="min-w-0 flex-1 gap-0.5">
                      <Text size="sm" bold className="text-foreground">
                        Pesanan &amp; Tiket QR
                      </Text>
                      <Text size="xs" className="text-muted-foreground">
                        Simpan riwayat pembelian dan lacak pengantaran.
                      </Text>
                    </VStack>
                  </HStack>
                </VStack>

                <Button
                  onPress={() => router.push('/login')}
                  variant="default"
                  size="lg"
                  className="h-12 w-full rounded-full">
                  <ButtonText size="sm">Masuk atau Daftar</ButtonText>
                </Button>
              </VStack>
            </Animated.View>
          ) : (
            user && (
              <>
                {/* Unboxed Editorial Identity Header */}
                <HStack className="items-center gap-4 pt-2">
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Ubah ikon dan profil"
                    onPress={openEditProfile}
                    className="relative h-16 w-16 items-center justify-center rounded-full bg-muted active:opacity-80">
                    <Ionicons
                      name={resolveAvatarIonicon(user.avatar_icon)}
                      size={26}
                      color={colors.primary}
                    />
                    <Box className="absolute -bottom-0.5 -right-0.5 h-6 w-6 items-center justify-center rounded-full border border-border bg-card">
                      <Ionicons name="pencil" size={11} color={colors.text} />
                    </Box>
                  </Pressable>

                  <VStack className="min-w-0 flex-1 gap-0.5">
                    <Heading size="xl" className="text-foreground" numberOfLines={1}>
                      {user.name}
                    </Heading>
                    <Text size="xs" className="text-muted-foreground" numberOfLines={1}>
                      {[user.email, user.phone].filter(Boolean).join(' · ') || 'Akun aktif'}
                    </Text>
                  </VStack>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Ubah profil"
                    onPress={openEditProfile}
                    className="min-h-[38px] items-center justify-center rounded-full bg-muted px-4 active:opacity-75">
                    <Text size="xs" bold className="text-foreground">
                      Ubah
                    </Text>
                  </Pressable>
                </HStack>

                {/* Asymmetric Tonal Impact Flow */}
                <VStack className="gap-2.5">
                  <HStack className="items-center justify-between rounded-2xl bg-secondary-muted/85 px-4 py-3.5">
                    <HStack className="items-center gap-3">
                      <Box className="h-10 w-10 items-center justify-center rounded-full bg-card/80">
                        <Ionicons name="leaf-outline" size={19} color={colors.secondary} />
                      </Box>
                      <VStack className="gap-0.5">
                        <Text size="xs" className="text-secondary-muted-foreground">
                          CO2e Tercegah
                        </Text>
                        <Text size="lg" bold className="text-secondary-muted-foreground">
                          {user.total_co2_saved.toFixed(2)} kg
                        </Text>
                      </VStack>
                    </HStack>
                    <Text size="xs" className="text-secondary-muted-foreground">
                      Dampak Pangan
                    </Text>
                  </HStack>

                  <HStack className="gap-2.5">
                    <VStack className="flex-1 gap-0.5 rounded-2xl bg-muted px-4 py-3">
                      <Text size="xs" className="text-muted-foreground">
                        Total Hemat
                      </Text>
                      <Text size="md" bold className="text-foreground">
                        {formatRupiah(user.total_money_saved)}
                      </Text>
                    </VStack>

                    <VStack className="min-w-[112px] gap-0.5 rounded-2xl bg-accent/85 px-4 py-3">
                      <Text size="xs" className="text-accent-foreground">
                        Poin
                      </Text>
                      <Text size="md" bold className="text-accent-foreground">
                        {user.points_balance}
                      </Text>
                    </VStack>
                  </HStack>
                </VStack>

                {/* Open, Borderless Settings List */}
                <VStack className="gap-1">
                  <Text size="xs" bold className="px-2 pb-1 text-muted-foreground">
                    Pengaturan Akun
                  </Text>

                  <ProfileActionRow
                    icon="person-outline"
                    label="Ubah Nama, Nomor HP & Ikon"
                    subtitle={user.phone || 'Lengkapi nomor WhatsApp Anda'}
                    iconColor={colors.primary}
                    trailingColor={colors.muted}
                    onPress={openEditProfile}
                  />

                  <ProfileActionRow
                    icon="lock-closed-outline"
                    label="Ubah Password"
                    subtitle="Perbarui keamanan kata sandi akun"
                    iconColor={colors.text}
                    trailingColor={colors.muted}
                    onPress={openChangePassword}
                  />

                  <ProfileActionRow
                    icon="chatbubble-ellipses-outline"
                    label="Bantuan & Laporan Admin"
                    subtitle="Kirim kendala, saran, atau pantau balasan"
                    trailingIcon={showFeedback ? 'chevron-up' : 'chevron-down'}
                    iconColor={colors.secondary}
                    trailingColor={colors.muted}
                    onPress={() => setShowFeedback((prev) => !prev)}
                  />
                </VStack>

                {showFeedback && (
                  <Animated.View entering={reducedMotion ? undefined : FadeIn.duration(180)}>
                    <FeedbackSectionCard authenticated={Boolean(user)} />
                  </Animated.View>
                )}

                <VStack className="pt-1">
                  <ProfileActionRow
                    icon="log-out-outline"
                    label={signingOut ? 'Keluar...' : 'Keluar dari Akun'}
                    iconColor={colors.danger}
                    iconBgClass="bg-destructive-muted"
                    labelClass="text-destructive"
                    trailingColor={undefined}
                    disabled={signingOut}
                    onPress={() => void handleSignOut()}
                  />
                </VStack>
              </>
            )
          )}
        </VStack>
      </ScrollView>

      {/* Edit Profile & Icon Modal */}
      <Modal isOpen={editProfileOpen} onClose={() => setEditProfileOpen(false)} size="md">
        <ModalBackdrop />
        <ModalContent className="rounded-2xl p-4">
          <ModalHeader>
            <Heading size="md" className="text-foreground">
              Ubah Profil
            </Heading>
            <ModalCloseButton
              accessibilityLabel="Tutup"
              className="min-h-[36px] min-w-[36px] items-center justify-center rounded-full">
              <Ionicons name="close" size={20} color={colors.text} />
            </ModalCloseButton>
          </ModalHeader>

          <ModalBody scrollEnabled={false} className="mt-3 mb-4">
            <VStack className="gap-3">
              <VStack className="gap-1.5">
                <Text size="xs" bold className="text-foreground">
                  Pilih Ikon Profil
                </Text>
                <HStack className="flex-wrap gap-2">
                  {AVATAR_ICON_OPTIONS.map((option) => {
                    const selected = editIcon === option.key;
                    return (
                      <Pressable
                        key={option.key}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        accessibilityLabel={`Ikon ${option.label}`}
                        onPress={() => setEditIcon(option.key)}
                        className={
                          selected
                            ? 'h-11 w-11 items-center justify-center rounded-full border-2 border-primary bg-muted'
                            : 'h-11 w-11 items-center justify-center rounded-full border border-border bg-card'
                        }>
                        <Ionicons
                          name={option.icon}
                          size={20}
                          color={selected ? colors.primary : colors.textSecondary}
                        />
                      </Pressable>
                    );
                  })}
                </HStack>
              </VStack>

              <FormControl isRequired>
                <FormControlLabel>
                  <FormControlLabelText>Nama Lengkap</FormControlLabelText>
                </FormControlLabel>
                <Input>
                  <InputField
                    value={editName}
                    onChangeText={setEditName}
                    placeholder="Nama lengkap"
                    placeholderTextColor={colors.muted}
                  />
                </Input>
              </FormControl>

              <FormControl>
                <FormControlLabel>
                  <FormControlLabelText>Nomor HP / WhatsApp</FormControlLabelText>
                </FormControlLabel>
                <Input>
                  <InputField
                    value={editPhone}
                    onChangeText={setEditPhone}
                    keyboardType="phone-pad"
                    placeholder="0812..."
                    placeholderTextColor={colors.muted}
                  />
                </Input>
              </FormControl>

              {profileError && (
                <Alert variant="destructive">
                  <AlertText className="text-xs">{profileError}</AlertText>
                </Alert>
              )}
            </VStack>
          </ModalBody>

          <ModalFooter>
            <Button
              className="w-full rounded-full"
              disabled={savingProfile}
              onPress={() => void handleSaveProfile()}>
              {savingProfile && <ButtonSpinner color={colors.onPrimary} />}
              <ButtonText>{savingProfile ? 'Menyimpan...' : 'Simpan Profil'}</ButtonText>
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Change Password Modal */}
      <Modal isOpen={passwordOpen} onClose={() => setPasswordOpen(false)} size="md">
        <ModalBackdrop />
        <ModalContent className="rounded-2xl p-4">
          <ModalHeader>
            <Heading size="md" className="text-foreground">
              Ubah Password
            </Heading>
            <ModalCloseButton
              accessibilityLabel="Tutup"
              className="min-h-[36px] min-w-[36px] items-center justify-center rounded-full">
              <Ionicons name="close" size={20} color={colors.text} />
            </ModalCloseButton>
          </ModalHeader>

          <ModalBody scrollEnabled={false} className="mt-3 mb-4">
            <VStack className="gap-3">
              <FormControl isRequired>
                <FormControlLabel>
                  <FormControlLabelText>Password Saat Ini</FormControlLabelText>
                </FormControlLabel>
                <Input>
                  <InputField
                    value={currentPassword}
                    onChangeText={setCurrentPassword}
                    secureTextEntry
                    placeholder="Masukkan password saat ini"
                    placeholderTextColor={colors.muted}
                  />
                </Input>
              </FormControl>

              <FormControl isRequired>
                <FormControlLabel>
                  <FormControlLabelText>Password Baru</FormControlLabelText>
                </FormControlLabel>
                <Input>
                  <InputField
                    value={newPassword}
                    onChangeText={setNewPassword}
                    secureTextEntry
                    placeholder="Minimal 8 karakter"
                    placeholderTextColor={colors.muted}
                  />
                </Input>
              </FormControl>

              <FormControl isRequired>
                <FormControlLabel>
                  <FormControlLabelText>Konfirmasi Password Baru</FormControlLabelText>
                </FormControlLabel>
                <Input>
                  <InputField
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    secureTextEntry
                    placeholder="Ketik ulang password baru"
                    placeholderTextColor={colors.muted}
                  />
                </Input>
              </FormControl>

              {passwordError && (
                <Alert variant="destructive">
                  <AlertText className="text-xs">{passwordError}</AlertText>
                </Alert>
              )}
            </VStack>
          </ModalBody>

          <ModalFooter>
            <Button
              className="w-full rounded-full"
              disabled={savingPassword}
              onPress={() => void handleSavePassword()}>
              {savingPassword && <ButtonSpinner color={colors.onPrimary} />}
              <ButtonText>{savingPassword ? 'Menyimpan...' : 'Simpan Password'}</ButtonText>
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </SafeAreaView>
  );
}
