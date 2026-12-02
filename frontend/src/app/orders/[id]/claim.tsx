import { Ionicons } from '@expo/vector-icons';
import { CameraView, type CameraType, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { Link, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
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
import {
  formatDateTimeId,
  formatRupiah,
  getClaimStatusMeta,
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
        quality: 0.75,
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
    const combinedNotes = [selectedCategory, trimmedNotes]
      .filter((part): part is string => Boolean(part))
      .join(': ');

    try {
      const createdClaim = await submitQualityClaim(order.id, {
        photoUri: capturedUri,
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
    const aiSummary =
      typeof claim.ai_verdict_json?.summary === 'string'
        ? claim.ai_verdict_json.summary
        : null;

    return (
      <View style={styles.sectionStack}>
        {submitSuccess && (
          <View
            style={[
              styles.feedbackCard,
              { backgroundColor: colors.secondaryMuted, borderColor: colors.border },
            ]}>
            <Ionicons name="checkmark-circle-outline" size={20} color={colors.onSecondaryMuted} />
            <Text style={[styles.feedbackText, { color: colors.onSecondaryMuted }]}>
              Bukti klaim kualitas berhasil dikirim dan sedang diproses AI.
            </Text>
          </View>
        )}

        <View
          style={[
            styles.card,
            { backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}>
          <View style={styles.cardHeaderRow}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              Status Klaim Kualitas
            </Text>
            <View style={[styles.badge, { backgroundColor: claimMeta.backgroundColor }]}>
              <Text style={[styles.badgeText, { color: claimMeta.textColor }]}>
                {claimMeta.label}
              </Text>
            </View>
          </View>

          {resolvedPhoto && (
            <Image
              source={{ uri: resolvedPhoto }}
              style={[styles.capturedImage, { borderColor: colors.border }]}
              contentFit="cover"
              accessibilityLabel={`Foto bukti klaim pesanan ${targetOrder.qr_token}`}
            />
          )}

          <View style={[styles.infoBox, { backgroundColor: colors.backgroundContainer }]}>
            <Text style={[styles.infoTitle, { color: colors.primary }]}>
              Evaluasi Kualitas AI
            </Text>
            <Text style={[styles.infoDesc, { color: colors.text }]}>
              {aiSummary ?? 'Foto bukti sudah disimpan dan sedang dianalisis Gemini Vision.'}
            </Text>
          </View>

          <Text style={[styles.metaText, { color: colors.textSecondary }]}>
            Diajukan pada: {formatDateTimeId(claim.created_at)}
          </Text>

          <View style={styles.actionPairRow}>
            <Pressable
              accessibilityRole="button"
              onPress={() => void loadOrder()}
              style={[
                styles.secondaryBtn,
                {
                  backgroundColor: colors.backgroundContainer,
                  borderColor: colors.border,
                },
              ]}>
              <Ionicons name="refresh-outline" size={16} color={colors.primary} />
              <Text style={[styles.secondaryBtnText, { color: colors.primary }]}>
                Muat Ulang Status
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.back()}
              style={[styles.primaryBtnCompact, { backgroundColor: colors.primaryContainer }]}>
              <Text style={[styles.primaryBtnText, { color: colors.onPrimary }]}>
                Kembali ke Tiket
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.container}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <View style={styles.topBar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Kembali"
              onPress={() => router.back()}
              style={[
                styles.backBtn,
                {
                  backgroundColor: colors.backgroundElement,
                  borderColor: colors.border,
                },
              ]}>
              <Ionicons name="arrow-back" size={20} color={colors.text} />
            </Pressable>
            <View style={styles.topTitleGroup}>
              <Text style={[styles.title, { color: colors.text }]}>Klaim Kualitas</Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                Foto langsung di lokasi tanpa unggah galeri
              </Text>
            </View>
          </View>

          {!authLoading && !user ? (
            <View
              style={[
                styles.stateCard,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              ]}>
              <Ionicons name="person-circle-outline" size={28} color={colors.primary} />
              <Text style={[styles.stateTitle, { color: colors.text }]}>
                Masuk untuk mengajukan klaim
              </Text>
              <Text style={[styles.stateDesc, { color: colors.textSecondary }]}>
                Klaim kualitas hanya dapat dikirim dari akun Food Hero pemilik pesanan.
              </Text>
              <Link href="/login" asChild>
                <Pressable
                  accessibilityRole="button"
                  style={StyleSheet.flatten([
                    styles.primaryBtn,
                    { backgroundColor: colors.primaryContainer },
                  ])}>
                  <Text style={[styles.primaryBtnText, { color: colors.onPrimary }]}>
                    Masuk Akun Food Hero
                  </Text>
                </Pressable>
              </Link>
            </View>
          ) : loadingOrder ? (
            <View
              style={[
                styles.stateCard,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              ]}>
              <ActivityIndicator size="small" color={colors.primaryContainer} />
              <Text style={[styles.stateDesc, { color: colors.textSecondary }]}>
                Memuat detail pesanan...
              </Text>
            </View>
          ) : loadError || !order ? (
            <View
              style={[
                styles.stateCard,
                { backgroundColor: colors.dangerMuted, borderColor: colors.border },
              ]}>
              <Ionicons name="alert-circle-outline" size={26} color={colors.danger} />
              <Text style={[styles.stateTitle, { color: colors.text }]}>
                Pesanan Tidak Dapat Dimuat
              </Text>
              <Text style={[styles.stateDesc, { color: colors.textSecondary }]}>
                {loadError ?? 'Detail pesanan tidak ditemukan.'}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => void loadOrder()}
                style={[styles.primaryBtn, { backgroundColor: colors.primaryContainer }]}>
                <Text style={[styles.primaryBtnText, { color: colors.onPrimary }]}>Coba Lagi</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                ]}>
                <View style={styles.cardHeaderRow}>
                  <View style={styles.orderTitleBlock}>
                    <Text style={[styles.storeLabel, { color: colors.secondary }]}>
                      {order.box?.merchant?.store_name ?? 'Mitra SisaRasa'}
                    </Text>
                    <Text style={[styles.cardTitle, { color: colors.text }]}>
                      {order.box?.title ?? 'Surprise Box'}
                    </Text>
                  </View>
                  <Text style={[styles.priceText, { color: colors.primary }]}>
                    {formatRupiah(order.total_paid)}
                  </Text>
                </View>
                <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                  Token {order.qr_token} · Diambil {formatDateTimeId(order.picked_up_at)}
                </Text>
              </View>

              {order.quality_claim ? (
                renderExistingClaim(order)
              ) : order.order_status !== 'picked_up' ? (
                <View
                  style={[
                    styles.stateCard,
                    { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                  ]}>
                  <Ionicons name="time-outline" size={26} color={colors.accent} />
                  <Text style={[styles.stateTitle, { color: colors.text }]}>
                    Pesanan Belum Diambil
                  </Text>
                  <Text style={[styles.stateDesc, { color: colors.textSecondary }]}>
                    Klaim kualitas hanya tersedia setelah tiket QR dipindai kasir dan status pesanan menjadi Sudah Diambil.
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.back()}
                    style={[styles.primaryBtn, { backgroundColor: colors.primaryContainer }]}>
                    <Text style={[styles.primaryBtnText, { color: colors.onPrimary }]}>
                      Kembali ke Tiket
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <>
                  <View
                    style={[
                      styles.card,
                      { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                    ]}>
                    <View style={styles.cardHeaderRow}>
                      <Text style={[styles.cardTitle, { color: colors.text }]}>
                        Bukti Foto Langsung
                      </Text>
                      <View style={[styles.badge, { backgroundColor: colors.primaryMuted }]}>
                        <Text style={[styles.badgeText, { color: colors.onPrimaryMuted }]}>
                          Tanpa Galeri
                        </Text>
                      </View>
                    </View>

                    {capturedUri ? (
                      <>
                        <Image
                          source={{ uri: capturedUri }}
                          style={[styles.capturedImage, { borderColor: colors.border }]}
                          contentFit="cover"
                          accessibilityLabel="Pratinjau foto kondisi makanan"
                        />
                        <View style={styles.actionPairRow}>
                          <Pressable
                            accessibilityRole="button"
                            onPress={() => setCapturedUri(null)}
                            style={[
                              styles.secondaryBtn,
                              {
                                backgroundColor: colors.backgroundContainer,
                                borderColor: colors.border,
                              },
                            ]}>
                            <Ionicons name="refresh-outline" size={16} color={colors.primary} />
                            <Text style={[styles.secondaryBtnText, { color: colors.primary }]}>
                              Ambil Ulang Foto
                            </Text>
                          </Pressable>
                        </View>
                      </>
                    ) : !cameraPermission ? (
                      <View
                        style={[
                          styles.cameraPlaceholder,
                          { backgroundColor: colors.backgroundContainer },
                        ]}>
                        <ActivityIndicator size="small" color={colors.primaryContainer} />
                        <Text style={[styles.stateDesc, { color: colors.textSecondary }]}>
                          Memeriksa izin kamera...
                        </Text>
                      </View>
                    ) : !cameraPermission.granted ? (
                      <View
                        style={[
                          styles.cameraPlaceholder,
                          {
                            backgroundColor: colors.backgroundContainer,
                            borderColor: colors.border,
                          },
                        ]}>
                        <Ionicons name="camera-outline" size={28} color={colors.primary} />
                        <Text style={[styles.stateTitle, { color: colors.text }]}>
                          Izin Kamera Diperlukan
                        </Text>
                        <Text style={[styles.stateDesc, { color: colors.textSecondary }]}>
                          Untuk mencegah unggahan foto lama, bukti kualitas wajib diambil langsung lewat kamera.
                        </Text>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => void requestCameraPermission()}
                          style={[
                            styles.primaryBtn,
                            { backgroundColor: colors.primaryContainer },
                          ]}>
                          <Text style={[styles.primaryBtnText, { color: colors.onPrimary }]}>
                            Aktifkan Kamera
                          </Text>
                        </Pressable>
                      </View>
                    ) : (
                      <>
                        <View style={[styles.viewfinderBox, { borderColor: colors.border }]}>
                          <CameraView
                            ref={cameraRef}
                            style={styles.cameraPreview}
                            facing={facing}
                          />
                          <View pointerEvents="none" style={styles.viewfinderOverlay}>
                            <View style={styles.cornerRow}>
                              <View style={[styles.cornerTL, { borderColor: colors.onPrimary }]} />
                              <View style={[styles.cornerTR, { borderColor: colors.onPrimary }]} />
                            </View>
                            <View style={styles.overlayBottom}>
                              <View style={styles.overlayHintPill}>
                                <Text style={styles.overlayHintText}>
                                  Posisikan makanan dan kemasan dalam bingkai
                                </Text>
                              </View>
                            </View>
                            <View style={styles.cornerRow}>
                              <View style={[styles.cornerBL, { borderColor: colors.onPrimary }]} />
                              <View style={[styles.cornerBR, { borderColor: colors.onPrimary }]} />
                            </View>
                          </View>
                        </View>

                        <View style={styles.actionPairRow}>
                          <Pressable
                            accessibilityRole="button"
                            onPress={() =>
                              setFacing((prev) => (prev === 'back' ? 'front' : 'back'))
                            }
                            style={[
                              styles.secondaryBtn,
                              {
                                backgroundColor: colors.backgroundContainer,
                                borderColor: colors.border,
                              },
                            ]}>
                            <Ionicons
                              name="camera-reverse-outline"
                              size={17}
                              color={colors.primary}
                            />
                            <Text style={[styles.secondaryBtnText, { color: colors.primary }]}>
                              Putar Kamera
                            </Text>
                          </Pressable>

                          <Pressable
                            accessibilityRole="button"
                            disabled={capturing}
                            onPress={() => void handleCapturePhoto()}
                            style={[
                              styles.primaryBtnCompact,
                              {
                                backgroundColor: colors.primaryContainer,
                                opacity: capturing ? 0.6 : 1,
                              },
                            ]}>
                            <Ionicons name="camera" size={17} color={colors.onPrimary} />
                            <Text style={[styles.primaryBtnText, { color: colors.onPrimary }]}>
                              {capturing ? 'Memotret...' : 'Ambil Foto'}
                            </Text>
                          </Pressable>
                        </View>
                      </>
                    )}
                  </View>

                  <View
                    style={[
                      styles.card,
                      { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                    ]}>
                    <View style={styles.cardHeaderRow}>
                      <View style={styles.gpsTitleRow}>
                        <Ionicons name="location-outline" size={18} color={colors.secondary} />
                        <Text style={[styles.cardTitle, { color: colors.text }]}>
                          Koordinat Lokasi GPS
                        </Text>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        disabled={fetchingGps}
                        onPress={() => void loadGps()}
                        style={[
                          styles.refreshGpsBtn,
                          {
                            backgroundColor: colors.backgroundContainer,
                            borderColor: colors.border,
                          },
                        ]}>
                        <Text style={[styles.refreshGpsText, { color: colors.primary }]}>
                          {fetchingGps ? 'Memuat...' : 'Perbarui'}
                        </Text>
                      </Pressable>
                    </View>
                    <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                      {gps
                        ? `${gpsStatus}: ${gps.latitude}, ${gps.longitude}${
                            gps.accuracyMeters !== null ? ` (±${gps.accuracyMeters} m)` : ''
                          }`
                        : gpsStatus}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.card,
                      { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                    ]}>
                    <Text style={[styles.cardTitle, { color: colors.text }]}>
                      Kendala &amp; Catatan Kondisi (Opsional)
                    </Text>
                    <View style={styles.chipGrid}>
                      {ISSUE_CATEGORIES.map((category) => {
                        const active = selectedCategory === category;
                        return (
                          <Pressable
                            key={category}
                            accessibilityRole="button"
                            accessibilityState={{ selected: active }}
                            onPress={() =>
                              setSelectedCategory((prev) => (prev === category ? null : category))
                            }
                            style={[
                              styles.issueChip,
                              {
                                backgroundColor: active
                                  ? colors.primaryContainer
                                  : colors.backgroundContainer,
                                borderColor: active ? colors.primaryContainer : colors.border,
                              },
                            ]}>
                            <Text
                              style={[
                                styles.issueChipText,
                                { color: active ? colors.onPrimary : colors.text },
                              ]}>
                              {category}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>

                    <TextInput
                      value={notes}
                      onChangeText={setNotes}
                      maxLength={300}
                      multiline
                      numberOfLines={3}
                      placeholder="Jelaskan kondisi makanan atau kemasan yang ditemukan..."
                      placeholderTextColor={colors.muted}
                      style={[
                        styles.notesInput,
                        {
                          backgroundColor: colors.backgroundContainer,
                          borderColor: colors.border,
                          color: colors.text,
                        },
                      ]}
                    />
                    <Text style={[styles.charCounter, { color: colors.muted }]}>
                      {notes.length}/300
                    </Text>
                  </View>

                  {submitError && (
                    <View
                      style={[
                        styles.feedbackCard,
                        { backgroundColor: colors.dangerMuted, borderColor: colors.border },
                      ]}>
                      <Ionicons name="alert-circle-outline" size={20} color={colors.danger} />
                      <Text style={[styles.feedbackText, { color: colors.text }]}>
                        {submitError}
                      </Text>
                    </View>
                  )}

                  <Pressable
                    accessibilityRole="button"
                    disabled={!capturedUri || submitting}
                    onPress={() => void handleSubmitClaim()}
                    style={[
                      styles.submitCta,
                      {
                        backgroundColor: colors.primaryContainer,
                        opacity: !capturedUri || submitting ? 0.5 : 1,
                      },
                    ]}>
                    {submitting ? (
                      <ActivityIndicator size="small" color={colors.onPrimary} />
                    ) : (
                      <Ionicons name="shield-checkmark-outline" size={18} color={colors.onPrimary} />
                    )}
                    <Text style={[styles.primaryBtnText, { color: colors.onPrimary }]}>
                      {submitting ? 'Mengirim Bukti Klaim...' : 'Kirim Klaim Kualitas'}
                    </Text>
                  </Pressable>

                  <View
                    style={[
                      styles.infoBox,
                      { backgroundColor: colors.backgroundContainer },
                    ]}>
                    <Text style={[styles.infoDesc, { color: colors.textSecondary }]}>
                      Bukti foto langsung dievaluasi oleh AI dan ditinjau admin SisaRasa untuk keputusan refund.
                    </Text>
                  </View>
                </>
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: Spacing.three,
    paddingBottom: Spacing.five,
    gap: Spacing.three,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitleGroup: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 13,
  },
  sectionStack: {
    gap: Spacing.three,
  },
  stateCard: {
    padding: Spacing.four,
    borderRadius: Radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    gap: Spacing.two,
  },
  stateTitle: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  stateDesc: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
    gap: Spacing.two,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.two,
  },
  orderTitleBlock: {
    flex: 1,
    gap: 2,
  },
  storeLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  priceText: {
    fontSize: 15,
    fontWeight: '800',
  },
  metaText: {
    fontSize: 13,
    lineHeight: 18,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  viewfinderBox: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  cameraPreview: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  viewfinderOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    padding: 14,
    justifyContent: 'space-between',
  },
  cornerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  cornerTL: {
    width: 22,
    height: 22,
    borderTopWidth: 2,
    borderLeftWidth: 2,
  },
  cornerTR: {
    width: 22,
    height: 22,
    borderTopWidth: 2,
    borderRightWidth: 2,
  },
  cornerBL: {
    width: 22,
    height: 22,
    borderBottomWidth: 2,
    borderLeftWidth: 2,
  },
  cornerBR: {
    width: 22,
    height: 22,
    borderBottomWidth: 2,
    borderRightWidth: 2,
  },
  overlayBottom: {
    alignItems: 'center',
  },
  overlayHintPill: {
    backgroundColor: 'rgba(34, 26, 21, 0.78)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  overlayHintText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  cameraPlaceholder: {
    padding: Spacing.four,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    gap: Spacing.two,
  },
  capturedImage: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  actionPairRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  primaryBtn: {
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnCompact: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  gpsTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  refreshGpsBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
  },
  refreshGpsText: {
    fontSize: 12,
    fontWeight: '700',
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  issueChip: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
  },
  issueChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  notesInput: {
    minHeight: 88,
    padding: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  charCounter: {
    fontSize: 11,
    textAlign: 'right',
  },
  feedbackCard: {
    padding: Spacing.three,
    borderRadius: Radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  feedbackText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  submitCta: {
    minHeight: 48,
    paddingHorizontal: 20,
    borderRadius: Radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  infoBox: {
    padding: 12,
    borderRadius: Radius.md,
    gap: 4,
  },
  infoTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  infoDesc: {
    fontSize: 12,
    lineHeight: 18,
  },
});
