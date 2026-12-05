import { Ionicons } from '@expo/vector-icons';
import { CameraView, type CameraType, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { Link, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, useColorScheme } from 'react-native';

import { Alert, AlertText } from '@/components/ui/alert';
import { Badge, BadgeText } from '@/components/ui/badge';
import { Box } from '@/components/ui/box';
import { Button, ButtonSpinner, ButtonText } from '@/components/ui/button';
import { Divider } from '@/components/ui/divider';
import {
  FormControl,
  FormControlHelper,
  FormControlHelperText,
  FormControlLabel,
  FormControlLabelText,
} from '@/components/ui/form-control';
import { Heading } from '@/components/ui/heading';
import { HStack } from '@/components/ui/hstack';
import { Pressable } from '@/components/ui/pressable';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { ScrollView } from '@/components/ui/scroll-view';
import { Spinner } from '@/components/ui/spinner';
import { Text } from '@/components/ui/text';
import { Textarea, TextareaInput } from '@/components/ui/textarea';
import { VStack } from '@/components/ui/vstack';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import {
  formatDateTimeId,
  formatRupiah,
  getClaimStatusMeta,
  resolveOrderLifecycleStatus,
} from '@/lib/format';
import {
  extractApiErrorMessage,
  fetchOrderDetail,
  resolveApiMediaUrl,
  submitQualityClaim,
} from '@/services/api';
import type { Order } from '@/types/sisarasa';

const ISSUE_CATEGORIES = [
  'Basi / Asam',
  'Tekstur Keras / Alot',
  'Kemasan Rusak',
  'Isi Tidak Sesuai',
] as const;

interface GpsReading {
  latitude: number;
  longitude: number;
  accuracyMeters: number | null;
}

export default function QualityClaimScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const { user, loading: authLoading } = useAuth();
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);

  const parsedOrderId = Number(id);

  const [order, setOrder] = useState<Order | null>(null);
  const [loadingOrder, setLoadingOrder] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [facing, setFacing] = useState<CameraType>('back');
  const [capturing, setCapturing] = useState(false);
  const [capturedUri, setCapturedUri] = useState<string | null>(null);

  const [gps, setGps] = useState<GpsReading | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string>('Mengambil koordinat GPS...');
  const [fetchingGps, setFetchingGps] = useState(false);

  const [rating, setRating] = useState<number>(5);
  const [refundRequested, setRefundRequested] = useState<boolean>(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const loadOrder = useCallback(async () => {
    if (!Number.isFinite(parsedOrderId)) {
      setLoadError('ID pesanan tidak valid.');
      setLoadingOrder(false);
      return;
    }
    if (!user) {
      setLoadingOrder(false);
      return;
    }

    setLoadingOrder(true);
    setLoadError(null);
    try {
      const response = await fetchOrderDetail(parsedOrderId);
      setOrder(response.data);
    } catch (error) {
      setLoadError(
        extractApiErrorMessage(error, 'Gagal memuat detail pesanan untuk klaim kualitas.'),
      );
    } finally {
      setLoadingOrder(false);
    }
  }, [parsedOrderId, user]);

  const loadGps = useCallback(async () => {
    setFetchingGps(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setGps(null);
        setGpsStatus('Izin lokasi ditolak; klaim tetap dapat diajukan tanpa koordinat.');
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      setGps({
        latitude: Number(position.coords.latitude.toFixed(6)),
        longitude: Number(position.coords.longitude.toFixed(6)),
        accuracyMeters:
          typeof position.coords.accuracy === 'number'
            ? Math.round(position.coords.accuracy)
            : null,
      });
      setGpsStatus('Koordinat GPS siap dilampirkan');
    } catch {
      setGps(null);
      setGpsStatus('Gagal mengambil lokasi saat ini; klaim tetap dapat dikirim.');
    } finally {
      setFetchingGps(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!authLoading) {
        void loadOrder();
      }
      void loadGps();
    }, [authLoading, loadOrder, loadGps]),
  );

  const handleCapturePhoto = async () => {
    if (!cameraRef.current || capturing) {
      return;
    }
    setCapturing(true);
    setSubmitError(null);
    try {
      const picture = await cameraRef.current.takePictureAsync({
        quality: 0.6,
      });
      if (picture?.uri) {
        setCapturedUri(picture.uri);
      } else {
        setSubmitError('Gagal menangkap gambar dari kamera. Silakan coba lagi.');
      }
    } catch {
      setSubmitError('Kamera tidak merespons. Pastikan izin kamera aktif lalu coba lagi.');
    } finally {
      setCapturing(false);
    }
  };

  const handleSubmitClaim = async () => {
    if (!order || !capturedUri || submitting) {
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    const trimmedNotes = notes.trim();
    const combinedNotes = [refundRequested ? selectedCategory : null, trimmedNotes]
      .filter((part): part is string => Boolean(part))
      .join(': ');

    try {
      const createdClaim = await submitQualityClaim(order.id, {
        photoUri: capturedUri,
        rating,
        refundRequested,
        latitude: gps?.latitude ?? null,
        longitude: gps?.longitude ?? null,
        notes: combinedNotes,
      });

      setOrder({
        ...order,
        quality_claim: createdClaim,
      });
      setCapturedUri(null);
      setSubmitSuccess(true);
    } catch (error) {
      setSubmitError(
        extractApiErrorMessage(error, 'Gagal mengirim bukti klaim kualitas.'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const renderExistingClaim = (targetOrder: Order) => {
    const claim = targetOrder.quality_claim;
    if (!claim) {
      return null;
    }

    const claimMeta = getClaimStatusMeta(claim.claim_status, colors);
    const resolvedPhoto = resolveApiMediaUrl(claim.photo_url);
    const verdict = claim.ai_verdict_json;
    const aiSummary = typeof verdict?.summary === 'string' ? verdict.summary : null;
    const consistencyVerdict = verdict?.consistency_verdict;
    const consistencyMeta =
      consistencyVerdict === 'sesuai_klaim'
        ? {
            label: 'Sesuai Klaim Penjual',
          }
        : consistencyVerdict === 'tidak_sesuai_klaim'
          ? {
              label: 'Tidak Sesuai Klaim',
            }
          : {
              label: 'Sedang Dievaluasi',
            };

    return (
      <VStack space="md">
        {submitSuccess && (
          <Alert variant="success">
            <AlertText className="text-xs">
              Penilaian dan foto verifikasi berhasil dikirim untuk evaluasi AI.
            </AlertText>
          </Alert>
        )}

        <Box
          className="rounded-2xl border border-border/75 bg-card p-4"
          style={{
            shadowColor: '#29211C',
            shadowOffset: { width: 0, height: 3 },
            shadowOpacity: 0.06,
            shadowRadius: 10,
            elevation: 2,
          }}>
          <VStack space="sm">
            <HStack className="items-center justify-between">
              <Heading size="md" className="text-foreground">
                Hasil Verifikasi
              </Heading>
              <Badge
                
                style={{ backgroundColor: claimMeta.backgroundColor }}>
                <BadgeText className="text-xs" style={{ color: claimMeta.textColor }}>
                  {claimMeta.label}
                </BadgeText>
              </Badge>
            </HStack>

            {typeof claim.rating === 'number' && (
              <HStack space="xs" className="items-center">
                {[1, 2, 3, 4, 5].map((starIndex) => (
                  <Ionicons
                    key={starIndex}
                    name={starIndex <= (claim.rating ?? 0) ? 'star' : 'star-outline'}
                    size={18}
                    color={colors.accent}
                  />
                ))}
                <Text size="sm" bold className="text-foreground pl-1">
                  {claim.rating}/5 Bintang
                </Text>
              </HStack>
            )}

            {claim.buyer_notes && (
              <Text size="xs" className="text-muted-foreground leading-4">
                Pesan Anda: &ldquo;{claim.buyer_notes}&rdquo;
              </Text>
            )}

            {resolvedPhoto && (
              <Box className="rounded-xl overflow-hidden border border-border">
                <Image
                  source={{ uri: resolvedPhoto }}
                  style={{ width: '100%', height: 220 }}
                  contentFit="cover"
                  accessibilityLabel={`Foto bukti penerimaan pesanan ${targetOrder.qr_token}`}
                />
              </Box>
            )}

            <Divider />

            <VStack space="xs">
              <HStack className="items-center justify-between">
                <Text size="xs" bold className="text-foreground">
                  Evaluasi Kesesuaian
                </Text>
                <Text size="xs" className="text-muted-foreground">
                  {consistencyMeta.label}
                </Text>
              </HStack>
              <Text size="xs" className="text-foreground leading-4">
                {aiSummary ??
                  'Foto bukti sedang dibandingkan dengan klaim penjual oleh Gemma AI.'}
              </Text>
            </VStack>

            <Divider />

            <VStack space="xs">
              <Text size="xs" className="text-muted-foreground">
                {claim.refund_requested
                  ? 'Status Refund Mitra: ' + claimMeta.label
                  : 'Anda memilih tidak mengajukan refund untuk pesanan ini.'}
              </Text>
              <Text size="xs" className="text-muted-foreground">
                Dikirim: {formatDateTimeId(claim.created_at)}
              </Text>
            </VStack>

            <HStack space="sm" className="pt-1">
              <Button
                onPress={() => void loadOrder()}
                size="sm"
                variant="outline"
                className="flex-1">
                <ButtonText size="sm" className="text-primary dark:text-primary-strong">
                  Muat Ulang
                </ButtonText>
              </Button>
              <Button onPress={() => router.back()} size="sm" variant="default" className="flex-1">
                <ButtonText size="sm">Kembali ke Tiket</ButtonText>
              </Button>
            </HStack>
          </VStack>
        </Box>
      </VStack>
    );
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
          Penilaian &amp; Verifikasi
        </Heading>
        <Box className="w-[40px]" />
      </HStack>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
          <VStack space="lg">
            {!authLoading && !user ? (
              <VStack className="items-center gap-3 py-10">
                <Box className="h-14 w-14 items-center justify-center rounded-full bg-muted">
                  <Ionicons name="person-outline" size={24} color={colors.primary} />
                </Box>
                <Text size="md" bold className="text-center text-foreground">
                  Masuk untuk mengirim verifikasi
                </Text>
                <Text size="xs" className="px-4 text-center text-muted-foreground">
                  Hanya pemilik pesanan Food Hero yang dapat mengirim ulasan &amp; foto.
                </Text>
                <Link href="/login" asChild>
                  <Button variant="default" size="default" className="h-11 rounded-full px-6">
                    <ButtonText size="sm">Masuk Akun Food Hero</ButtonText>
                  </Button>
                </Link>
              </VStack>
            ) : loadingOrder ? (
              <VStack className="items-center gap-3 py-12">
                <Spinner size="small" color={colors.primaryContainer} />
                <Text size="xs" className="text-muted-foreground">
                  Memuat detail pesanan...
                </Text>
              </VStack>
            ) : loadError || !order ? (
              <VStack className="items-center gap-3 py-10">
                <Box className="h-14 w-14 items-center justify-center rounded-full bg-destructive-muted">
                  <Ionicons name="alert-circle-outline" size={24} color={colors.danger} />
                </Box>
                <Text size="md" bold className="text-foreground">
                  Pesanan Tidak Dapat Dimuat
                </Text>
                <Text size="xs" className="px-4 text-center text-muted-foreground">
                  {loadError ?? 'Detail pesanan tidak ditemukan.'}
                </Text>
                <Button
                  onPress={() => void loadOrder()}
                  variant="default"
                  size="sm"
                  className="rounded-full px-6">
                  <ButtonText size="sm">Coba Lagi</ButtonText>
                </Button>
              </VStack>
            ) : (
              <>
                <VStack className="gap-1.5 rounded-2xl bg-muted px-4 py-3.5">
                  <HStack className="items-center justify-between">
                    <VStack className="flex-1">
                      <Text size="xs" bold className="text-secondary">
                        {order.box?.merchant?.store_name ?? 'Mitra SisaRasa'}
                      </Text>
                      <Heading size="md" className="text-foreground">
                        {order.box?.title ?? 'Surprise Box'}
                      </Heading>
                    </VStack>
                    <Text size="md" bold className="text-primary dark:text-primary-strong">
                      {formatRupiah(order.total_paid)}
                    </Text>
                  </HStack>
                  <Text size="xs" className="text-muted-foreground">
                    Token {order.qr_token} · Diambil {formatDateTimeId(order.picked_up_at)}
                  </Text>
                </VStack>

                {order.quality_claim ? (
                  renderExistingClaim(order)
                ) : resolveOrderLifecycleStatus(order) !== 'diterima' ? (
                  <VStack className="items-center gap-3 py-8">
                    <Box className="h-14 w-14 items-center justify-center rounded-full bg-muted">
                      <Ionicons name="time-outline" size={24} color={colors.primary} />
                    </Box>
                    <Text size="md" bold className="text-foreground">
                      Pesanan Belum Diterima
                    </Text>
                    <Text size="xs" className="px-4 text-center leading-4 text-muted-foreground">
                      Penilaian bintang, verifikasi foto AI, dan opsi refund terbuka setelah pesanan diterima.
                    </Text>
                    <Button
                      onPress={() => router.back()}
                      size="sm"
                      variant="default"
                      className="rounded-full px-6">
                      <ButtonText size="sm">Kembali ke Tiket</ButtonText>
                    </Button>
                  </VStack>
                ) : (
                  <VStack space="md">
                    {/* Direct Camera Section */}
                    <Box
                      className="rounded-2xl border border-border/75 bg-card p-4"
                      style={{
                        shadowColor: '#29211C',
                        shadowOffset: { width: 0, height: 3 },
                        shadowOpacity: 0.06,
                        shadowRadius: 10,
                        elevation: 2,
                      }}>
                      <VStack space="sm">
                        <HStack className="items-center justify-between">
                          <Heading size="sm" className="text-foreground">
                            Bukti Foto Langsung
                          </Heading>
                          <Text size="xs" className="text-muted-foreground">
                            Tanpa galeri
                          </Text>
                        </HStack>

                        {capturedUri ? (
                          <VStack space="sm">
                            <Box className="rounded-xl overflow-hidden border border-border">
                              <Image
                                source={{ uri: capturedUri }}
                                style={{ width: '100%', height: 220 }}
                                contentFit="cover"
                                accessibilityLabel="Pratinjau foto kondisi makanan"
                              />
                            </Box>
                            <Button
                              onPress={() => setCapturedUri(null)}
                              size="sm"
                              variant="outline">
                              <ButtonText
                                size="sm"
                                className="text-primary dark:text-primary-strong">
                                Ambil Ulang Foto
                              </ButtonText>
                            </Button>
                          </VStack>
                        ) : !cameraPermission ? (
                          <Box className="h-[180px] rounded-xl bg-muted items-center justify-center p-4 gap-3">
                            <Spinner size="small" color={colors.primaryContainer} />
                            <Text size="xs" className="text-muted-foreground">
                              Memeriksa izin kamera...
                            </Text>
                          </Box>
                        ) : !cameraPermission.granted ? (
                          <Box className="rounded-xl bg-muted border border-border items-center justify-center p-4 gap-3">
                            <Text size="sm" bold className="text-foreground">
                              Izin Kamera Diperlukan
                            </Text>
                            <Text size="xs" className="text-muted-foreground text-center leading-4">
                              Foto kondisi pesanan wajib diambil langsung lewat kamera.
                            </Text>
                            <Button
                              onPress={() => void requestCameraPermission()}
                              size="sm"
                              variant="default">
                              <ButtonText size="sm">Aktifkan Kamera</ButtonText>
                            </Button>
                          </Box>
                        ) : (
                          <VStack space="sm">
                            <Box className="h-[250px] w-full rounded-xl overflow-hidden border border-border bg-black">
                              <CameraView
                                ref={cameraRef}
                                style={{ width: '100%', height: '100%' }}
                                facing={facing}
                              />
                            </Box>

                            <HStack space="sm">
                              <Button
                                onPress={() =>
                                  setFacing((prev) => (prev === 'back' ? 'front' : 'back'))
                                }
                                size="sm"
                                variant="outline"
                                className="flex-1">
                                <ButtonText
                                  size="sm"
                                  className="text-primary dark:text-primary-strong">
                                  Putar
                                </ButtonText>
                              </Button>

                              <Button
                                disabled={capturing}
                                onPress={() => void handleCapturePhoto()}
                                size="sm"
                                variant="default"
                                className="flex-1">
                                {capturing ? (
                                  <ButtonSpinner color={colors.onPrimary} />
                                ) : (
                                  <Ionicons name="camera" size={16} color={colors.onPrimary} />
                                )}
                                <ButtonText size="sm">
                                  {capturing ? 'Memotret...' : 'Ambil Foto'}
                                </ButtonText>
                              </Button>
                            </HStack>
                          </VStack>
                        )}
                      </VStack>
                    </Box>

                    {/* GPS Strip */}
                    <VStack space="xs" className="rounded-2xl bg-muted p-4">
                        <HStack className="items-center justify-between">
                          <HStack space="xs" className="items-center">
                            <Text size="xs" bold className="text-foreground">
                              Lokasi GPS
                            </Text>
                          </HStack>
                          <Button
                            disabled={fetchingGps}
                            onPress={() => void loadGps()}
                            size="sm"
                            variant="link">
                            <ButtonText size="sm">
                              {fetchingGps ? 'Memuat...' : 'Perbarui'}
                            </ButtonText>
                          </Button>
                        </HStack>
                        <Text size="xs" className="text-muted-foreground">
                          {gps
                            ? `${gpsStatus}: ${gps.latitude}, ${gps.longitude}${
                                gps.accuracyMeters !== null ? ` (±${gps.accuracyMeters} m)` : ''
                              }`
                            : gpsStatus}
                        </Text>
                    </VStack>

                    {/* Rating & Refund Card */}
                    <Box
                      className="rounded-2xl border border-border/75 bg-card p-4"
                      style={{
                        shadowColor: '#29211C',
                        shadowOffset: { width: 0, height: 3 },
                        shadowOpacity: 0.06,
                        shadowRadius: 10,
                        elevation: 2,
                      }}>
                      <VStack space="md">
                        <VStack space="xs">
                          <Heading size="sm" className="text-foreground">
                            Rating Bintang (Produk &amp; Toko)
                          </Heading>
                          <HStack space="xs" className="items-center">
                            {[1, 2, 3, 4, 5].map((starValue) => {
                              const selected = starValue <= rating;
                              return (
                                <Button
                                  key={starValue}
                                  accessibilityLabel={`Beri ${starValue} bintang`}
                                  onPress={() => setRating(starValue)}
                                  size="icon"
                                  variant={selected ? 'secondary' : 'outline'}>
                                  <Ionicons
                                    name={selected ? 'star' : 'star-outline'}
                                    size={20}
                                    color={selected ? colors.onPrimary : colors.muted}
                                  />
                                </Button>
                              );
                            })}
                            <Text size="sm" bold className="text-foreground pl-2">
                              {rating}/5
                            </Text>
                          </HStack>
                        </VStack>

                        <Divider />

                        <VStack space="xs">
                          <Heading size="sm" className="text-foreground">
                            Kesesuaian &amp; Pengajuan Refund
                          </Heading>
                          <HStack space="sm">
                            <Button
                              onPress={() => setRefundRequested(false)}
                              size="sm"
                              variant={!refundRequested ? 'secondary' : 'outline'}
                              className="flex-1">
                              <ButtonText size="sm">Ulasan Saja</ButtonText>
                            </Button>
                            <Button
                              onPress={() => setRefundRequested(true)}
                              size="sm"
                              variant={refundRequested ? 'destructive' : 'outline'}
                              className="flex-1">
                              <ButtonText size="sm">Ajukan Refund</ButtonText>
                            </Button>
                          </HStack>

                          {refundRequested && (
                            <HStack space="xs" className="flex-wrap pt-1">
                              {ISSUE_CATEGORIES.map((category) => {
                                const active = selectedCategory === category;
                                return (
                                  <Button
                                    key={category}
                                    accessibilityState={{ selected: active }}
                                    onPress={() =>
                                      setSelectedCategory((prev) =>
                                        prev === category ? null : category,
                                      )
                                    }
                                    size="sm"
                                    variant={active ? 'default' : 'outline'}>
                                    <ButtonText size="sm">{category}</ButtonText>
                                  </Button>
                                );
                              })}
                            </HStack>
                          )}
                        </VStack>

                        <FormControl>
                          <FormControlLabel>
                            <FormControlLabelText>
                              {refundRequested ? 'Alasan Refund' : 'Ulasan Pesanan'}
                            </FormControlLabelText>
                          </FormControlLabel>
                          <Textarea size="md">
                            <TextareaInput
                              value={notes}
                              onChangeText={setNotes}
                              maxLength={300}
                              numberOfLines={3}
                              placeholder={
                                refundRequested
                                  ? 'Jelaskan ketidaksesuaian pesanan...'
                                  : 'Tulis ulasan kualitas makanan dan toko...'
                              }
                              placeholderTextColor={colors.muted}
                            />
                          </Textarea>
                          <FormControlHelper>
                            <FormControlHelperText>{notes.length}/300</FormControlHelperText>
                          </FormControlHelper>
                        </FormControl>
                      </VStack>
                    </Box>

                    {submitError && (
                      <Alert variant="destructive">
                        <AlertText className="text-xs">{submitError}</AlertText>
                      </Alert>
                    )}

                    <Button
                      disabled={!capturedUri || submitting}
                      onPress={() => void handleSubmitClaim()}
                      size="lg"
                      variant="default"
                      className="h-12 rounded-full">
                      {submitting && <ButtonSpinner color={colors.onPrimary} />}
                      <ButtonText>
                        {submitting
                          ? 'Mengirim Penilaian...'
                          : refundRequested
                            ? 'Kirim Ulasan & Ajukan Refund'
                            : 'Kirim Penilaian & Verifikasi Foto'}
                      </ButtonText>
                    </Button>

                    <Text size="xs" className="text-muted-foreground text-center leading-4">
                      Foto dibandingkan AI terhadap klaim penjual. Persetujuan refund diputuskan oleh Mitra.
                    </Text>
                  </VStack>
                )}
              </>
            )}
          </VStack>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
