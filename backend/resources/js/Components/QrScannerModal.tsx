import jsQR from 'jsqr';
import { AlertCircle, Camera, ImageUp, RefreshCw, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
    Alert,
    AlertText,
    Box,
    Button,
    ButtonSpinner,
    ButtonText,
    Heading,
    HStack,
    Modal,
    ModalBackdrop,
    ModalBody,
    ModalCloseButton,
    ModalContent,
    ModalFooter,
    ModalHeader,
    Text,
    VStack,
} from '@/Components/ui';

interface QrScannerModalProps {
    isOpen: boolean;
    onClose: () => void;
    onDetected: (qrToken: string) => void;
}

function normalizeScannedQrValue(raw: string): string {
    const trimmed = raw.trim();
    const tokenMatch = trimmed.match(/\b(SSR-[A-Z0-9-]+)\b/i);
    if (tokenMatch) {
        return tokenMatch[1].toUpperCase();
    }
    return trimmed;
}

export default function QrScannerModal({ isOpen, onClose, onDetected }: QrScannerModalProps) {
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const detectedLockRef = useRef(false);

    const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
    const [startingCamera, setStartingCamera] = useState(false);
    const [cameraReady, setCameraReady] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const stopStream = useCallback(() => {
        if (streamRef.current) {
            for (const track of streamRef.current.getTracks()) {
                track.stop();
            }
            streamRef.current = null;
        }
        if (videoRef.current) {
            videoRef.current.srcObject = null;
        }
        setCameraReady(false);
    }, []);

    const finishWithToken = useCallback(
        (rawValue: string) => {
            if (detectedLockRef.current) {
                return;
            }
            const normalized = normalizeScannedQrValue(rawValue);
            if (!normalized) {
                return;
            }
            detectedLockRef.current = true;
            stopStream();
            onDetected(normalized);
            onClose();
        },
        [onClose, onDetected, stopStream],
    );

    useEffect(() => {
        if (!isOpen) {
            stopStream();
            detectedLockRef.current = false;
            setErrorMsg(null);
            return;
        }

        let cancelled = false;
        detectedLockRef.current = false;
        setStartingCamera(true);
        setErrorMsg(null);

        const startCamera = async () => {
            if (
                typeof navigator === 'undefined' ||
                !navigator.mediaDevices ||
                typeof navigator.mediaDevices.getUserMedia !== 'function'
            ) {
                setStartingCamera(false);
                setErrorMsg(
                    'Kamera tidak didukung di browser ini. Gunakan tombol Pilih Gambar QR di bawah atau ketik kode token manual.',
                );
                return;
            }

            try {
                stopStream();
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: {
                        facingMode: { ideal: facingMode },
                        width: { ideal: 640 },
                        height: { ideal: 480 },
                    },
                    audio: false,
                });

                if (cancelled) {
                    for (const track of stream.getTracks()) {
                        track.stop();
                    }
                    return;
                }

                streamRef.current = stream;
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    await videoRef.current.play().catch(() => undefined);
                }
                setCameraReady(true);
            } catch {
                if (!cancelled) {
                    setErrorMsg(
                        'Izin kamera ditolak atau kamera tidak ditemukan. Izinkan akses kamera di browser atau unggah gambar QR.',
                    );
                }
            } finally {
                if (!cancelled) {
                    setStartingCamera(false);
                }
            }
        };

        void startCamera();

        return () => {
            cancelled = true;
            stopStream();
        };
    }, [isOpen, facingMode, stopStream]);

    useEffect(() => {
        if (!isOpen || !cameraReady) {
            return;
        }

        const timer = window.setInterval(() => {
            const video = videoRef.current;
            if (!video || video.readyState < HTMLMediaElement.HAVE_ENOUGH_DATA) {
                return;
            }

            const width = video.videoWidth;
            const height = video.videoHeight;
            if (width <= 0 || height <= 0) {
                return;
            }

            let canvas = canvasRef.current;
            if (!canvas) {
                canvas = document.createElement('canvas');
                canvasRef.current = canvas;
            }

            const scale = width > 640 ? 640 / width : 1;
            const targetW = Math.max(1, Math.floor(width * scale));
            const targetH = Math.max(1, Math.floor(height * scale));
            canvas.width = targetW;
            canvas.height = targetH;

            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (!ctx) {
                return;
            }

            ctx.drawImage(video, 0, 0, targetW, targetH);
            const imageData = ctx.getImageData(0, 0, targetW, targetH);
            const result = jsQR(imageData.data, targetW, targetH, {
                inversionAttempts: 'attemptBoth',
            });

            if (result?.data) {
                finishWithToken(result.data);
            }
        }, 160);

        return () => window.clearInterval(timer);
    }, [isOpen, cameraReady, finishWithToken]);

    const handleImageUpload = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) {
            return;
        }

        setErrorMsg(null);
        const objectUrl = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            try {
                const maxDim = 1000;
                const scale =
                    Math.max(img.width, img.height) > maxDim
                        ? maxDim / Math.max(img.width, img.height)
                        : 1;
                const w = Math.max(1, Math.floor(img.width * scale));
                const h = Math.max(1, Math.floor(img.height * scale));
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    setErrorMsg('Gagal membaca gambar QR.');
                    return;
                }
                ctx.drawImage(img, 0, 0, w, h);
                const imageData = ctx.getImageData(0, 0, w, h);
                const result = jsQR(imageData.data, w, h, {
                    inversionAttempts: 'attemptBoth',
                });
                if (result?.data) {
                    finishWithToken(result.data);
                } else {
                    setErrorMsg('Kode QR tidak terdeteksi pada gambar tersebut.');
                }
            } finally {
                URL.revokeObjectURL(objectUrl);
            }
        };
        img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            setErrorMsg('Format berkas gambar tidak dapat dibuka.');
        };
        img.src = objectUrl;
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} size="sm">
            <ModalBackdrop />
            <ModalContent aria-labelledby="qr-scanner-modal-title">
                <ModalHeader>
                    <VStack>
                        <Heading as="h2" id="qr-scanner-modal-title" size="md">
                            Scan QR Pengambilan
                        </Heading>
                        <Text size="xs" muted>
                            Arahkan kamera ke tiket QR Code pembeli Food Hero
                        </Text>
                    </VStack>
                    <ModalCloseButton aria-label="Tutup pemindai QR">
                        <X className="h-5 w-5" aria-hidden="true" />
                    </ModalCloseButton>
                </ModalHeader>

                <ModalBody>
                    <VStack space="md">
                        <Box className="relative aspect-square w-full overflow-hidden rounded-2xl border border-outline-variant bg-on-surface">
                            <video
                                ref={videoRef}
                                playsInline
                                muted
                                className="h-full w-full object-cover"
                            />

                            {cameraReady && (
                                <Box
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-surface/80"
                                />
                            )}

                            {startingCamera && (
                                <Box className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-on-surface/80 text-surface">
                                    <ButtonSpinner />
                                    <Text size="xs" className="text-surface">
                                        Mengaktifkan kamera...
                                    </Text>
                                </Box>
                            )}

                            {!startingCamera && !cameraReady && (
                                <Box className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-surface-container p-6 text-center">
                                    <Camera className="h-8 w-8 text-muted" aria-hidden="true" />
                                    <Text size="xs" muted>
                                        Kamera belum aktif. Gunakan tombol gambar QR bila perangkat tanpa webcam.
                                    </Text>
                                </Box>
                            )}
                        </Box>

                        {errorMsg && (
                            <Alert variant="destructive">
                                <AlertCircle
                                    className="mt-0.5 h-4 w-4 shrink-0"
                                    aria-hidden="true"
                                />
                                <AlertText>{errorMsg}</AlertText>
                            </Alert>
                        )}

                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleImageUpload}
                            className="sr-only"
                        />
                    </VStack>
                </ModalBody>

                <ModalFooter className="justify-between">
                    <HStack space="sm">
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                                setFacingMode((prev) =>
                                    prev === 'environment' ? 'user' : 'environment',
                                )
                            }
                            className="rounded-xl"
                        >
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                            <ButtonText>Kamera</ButtonText>
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => fileInputRef.current?.click()}
                            className="rounded-xl"
                        >
                            <ImageUp className="h-3.5 w-3.5" aria-hidden="true" />
                            <ButtonText>Pilih Gambar QR</ButtonText>
                        </Button>
                    </HStack>

                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={onClose}
                        className="rounded-xl"
                    >
                        <ButtonText>Tutup</ButtonText>
                    </Button>
                </ModalFooter>
            </ModalContent>
        </Modal>
    );
}
