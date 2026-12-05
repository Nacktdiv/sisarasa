import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, useColorScheme } from 'react-native';

import { FeedbackSectionCard } from '@/components/feedback-section-card';
import { OfflineBanner } from '@/components/offline-banner';
import { Alert, AlertText } from '@/components/ui/alert';
import { Box } from '@/components/ui/box';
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

export default function ProfileScreen() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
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
        contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 20 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primaryContainer}
          />
        }>
        <VStack className="gap-6">
          <Heading size="xl" className="text-foreground">
            Profil
          </Heading>

          <OfflineBanner onRetry={() => void refreshUser()} />

          {statusMessage && (
            <Alert variant="success">
              <AlertText className="text-xs">{statusMessage}</AlertText>
            </Alert>
          )}

          {!loading && !user ? (
            <Card className="p-4">
              <VStack className="gap-3">
                <VStack className="gap-1">
                  <Heading size="md" className="text-foreground">
                    Masuk ke Akun SisaRasa
                  </Heading>
                  <Text size="xs" className="text-muted-foreground">
                    Kelola profil, lihat ringkasan penyelamatan pangan, dan simpan pesanan Anda.
                  </Text>
                </VStack>
                <Button onPress={() => router.push('/login')} variant="default">
                  <ButtonText size="sm">Masuk atau Daftar</ButtonText>
                </Button>
              </VStack>
            </Card>
          ) : (
            user && (
              <>
                {/* Identity & Minimalist Environmental Impact Card */}
                <Card className="p-4">
                  <VStack className="gap-4">
                    <HStack className="items-center gap-3">
                      <Box className="h-12 w-12 items-center justify-center rounded-xl border border-border bg-muted">
                        <Ionicons
                          name={resolveAvatarIonicon(user.avatar_icon)}
                          size={22}
                          color={colors.primary}
                        />
                      </Box>

                      <VStack className="min-w-0 flex-1 gap-0.5">
                        <Heading size="md" className="text-foreground" numberOfLines={1}>
                          {user.name}
                        </Heading>
                        <Text size="xs" className="text-muted-foreground" numberOfLines={1}>
                          {[user.email, user.phone].filter(Boolean).join(' · ') || 'Akun aktif'}
                        </Text>
                      </VStack>

                      <Button onPress={openEditProfile} size="sm" variant="outline">
                        <ButtonText size="sm">Ubah</ButtonText>
                      </Button>
                    </HStack>

                    <Divider />

                    <HStack className="items-start justify-between gap-2">
                      <VStack className="flex-1 gap-0.5">
                        <Text size="md" bold className="text-secondary">
                          {user.total_co2_saved.toFixed(2)} kg
                        </Text>
                        <Text size="xs" className="text-muted-foreground">
                          CO2e Tercegah
                        </Text>
                      </VStack>

                      <VStack className="flex-1 gap-0.5">
                        <Text size="md" bold className="text-foreground">
                          {formatRupiah(user.total_money_saved)}
                        </Text>
                        <Text size="xs" className="text-muted-foreground">
                          Total Hemat
                        </Text>
                      </VStack>

                      <VStack className="items-end gap-0.5">
                        <Text size="md" bold className="text-primary dark:text-primary-strong">
                          {user.points_balance}
                        </Text>
                        <Text size="xs" className="text-muted-foreground">
                          Poin
                        </Text>
                      </VStack>
                    </HStack>
                  </VStack>
                </Card>

                {/* Settings Menu Card */}
                <Card className="overflow-hidden gap-0 p-0">
                  <Pressable
                    accessibilityRole="button"
                    onPress={openEditProfile}
                    className="min-h-[48px] flex-row items-center justify-between px-4 py-3.5">
                    <Text size="sm" bold className="text-foreground">
                      Ubah Nama, Nomor HP &amp; Ikon
                    </Text>
                    <Ionicons name="chevron-forward" size={16} color={colors.muted} />
                  </Pressable>

                  <Divider />

                  <Pressable
                    accessibilityRole="button"
                    onPress={openChangePassword}
                    className="min-h-[48px] flex-row items-center justify-between px-4 py-3.5">
                    <Text size="sm" bold className="text-foreground">
                      Ubah Password
                    </Text>
                    <Ionicons name="chevron-forward" size={16} color={colors.muted} />
                  </Pressable>

                  <Divider />

                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setShowFeedback((prev) => !prev)}
                    className="min-h-[48px] flex-row items-center justify-between px-4 py-3.5">
                    <Text size="sm" bold className="text-foreground">
                      Bantuan &amp; Laporan Admin
                    </Text>
                    <Ionicons
                      name={showFeedback ? 'chevron-up' : 'chevron-down'}
                      size={16}
                      color={colors.muted}
                    />
                  </Pressable>

                  <Divider />

                  <Pressable
                    accessibilityRole="button"
                    disabled={signingOut}
                    onPress={() => void handleSignOut()}
                    className="min-h-[48px] flex-row items-center justify-between px-4 py-3.5">
                    <Text size="sm" bold className="text-destructive">
                      {signingOut ? 'Keluar...' : 'Keluar dari Akun'}
                    </Text>
                  </Pressable>
                </Card>

                {showFeedback && <FeedbackSectionCard authenticated={Boolean(user)} />}
              </>
            )
          )}
        </VStack>
      </ScrollView>

      {/* Edit Profile & Icon Modal */}
      <Modal isOpen={editProfileOpen} onClose={() => setEditProfileOpen(false)} size="md">
        <ModalBackdrop />
        <ModalContent className="p-4">
          <ModalHeader>
            <Heading size="md" className="text-foreground">
              Ubah Profil
            </Heading>
            <ModalCloseButton
              accessibilityLabel="Tutup"
              className="min-h-[36px] min-w-[36px] items-center justify-center">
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
                            ? 'h-11 w-11 items-center justify-center rounded-xl border-2 border-primary bg-muted'
                            : 'h-11 w-11 items-center justify-center rounded-xl border border-border bg-card'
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
              className="w-full"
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
        <ModalContent className="p-4">
          <ModalHeader>
            <Heading size="md" className="text-foreground">
              Ubah Password
            </Heading>
            <ModalCloseButton
              accessibilityLabel="Tutup"
              className="min-h-[36px] min-w-[36px] items-center justify-center">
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
              className="w-full"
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
