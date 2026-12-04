import { Head, useForm, usePage } from '@inertiajs/react';
import { AlertCircle, ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
    Alert,
    AlertText,
    Box,
    Button,
    ButtonSpinner,
    ButtonText,
    Card,
    Divider,
    FormControl,
    FormControlError,
    FormControlErrorText,
    FormControlLabel,
    FormControlLabelText,
    Heading,
    HStack,
    Input,
    InputField,
    Text,
    VStack,
} from '@/Components/ui';
import type { SharedPortalProps } from '@/types/portal';

export default function Login() {
    const { props } = usePage<SharedPortalProps>();
    const [showPassword, setShowPassword] = useState(false);

    const form = useForm({
        email: '',
        password: '',
        remember: false,
    });

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        form.post('/login', {
            onFinish: () => form.reset('password'),
        });
    };

    const flashSuccess = props.flash?.success;
    const flashError = props.flash?.error;

    return (
        <>
            <Head title="Masuk Portal" />
            <Box className="flex min-h-screen items-center justify-center bg-surface p-4 text-on-surface sm:p-8">
                <main className="w-full max-w-5xl">
                    <Card
                        size="none"
                        className="overflow-hidden rounded-3xl border-outline-variant bg-card p-3 shadow-sm sm:p-4"
                    >
                    <Box className="grid grid-cols-1 items-stretch gap-2 md:min-h-[600px] md:grid-cols-2">
                        {/* Left Editorial Visual */}
                        <Box className="hidden overflow-hidden rounded-2xl bg-surface-container md:block">
                            <img
                                src="/images/dump.jpeg"
                                alt="Selamatkan pangan berlebih dari pembuangan bersama SisaRasa"
                                className="h-full w-full object-cover object-[50%_58%]"
                            />
                        </Box>

                        {/* Right Form Column */}
                        <Box className="flex flex-col justify-between px-5 py-7 sm:px-10 sm:py-10 md:px-12">
                            <HStack space="sm">
                                <img
                                    src="/images/sisarasa-logo.png"
                                    alt="Logo SisaRasa"
                                    className="h-9 w-9 shrink-0 rounded-full object-cover"
                                />
                                <Text size="sm" bold className="tracking-tight text-primary">
                                    SisaRasa
                                </Text>
                            </HStack>

                            <Box className="mx-auto my-auto w-full max-w-[360px] py-8">
                                <VStack space="xs" className="mb-6">
                                    <Heading as="h1" size="2xl" className="tracking-tight">
                                        Selamat Datang
                                    </Heading>
                                    <Text size="sm" muted className="leading-relaxed">
                                        Masuk ke portal Mitra UMKM dan Admin untuk mengelola stok
                                        surplus serta verifikasi pesanan.
                                    </Text>
                                </VStack>

                                {flashSuccess && (
                                    <Alert variant="success" className="mb-4">
                                        <CheckCircle2
                                            className="mt-0.5 h-4 w-4 shrink-0"
                                            aria-hidden="true"
                                        />
                                        <AlertText>{flashSuccess}</AlertText>
                                    </Alert>
                                )}

                                {flashError && (
                                    <Alert variant="destructive" className="mb-4">
                                        <AlertCircle
                                            className="mt-0.5 h-4 w-4 shrink-0"
                                            aria-hidden="true"
                                        />
                                        <AlertText>{flashError}</AlertText>
                                    </Alert>
                                )}

                                <form onSubmit={handleSubmit}>
                                    <VStack space="md">
                                        <FormControl
                                            isRequired
                                            isInvalid={Boolean(form.errors.email)}
                                        >
                                            <FormControlLabel
                                                htmlFor="portal-email"
                                                className="sr-only"
                                            >
                                                <FormControlLabelText>Email Akun</FormControlLabelText>
                                            </FormControlLabel>
                                            <Input className="rounded-xl border-outline-variant bg-surface-container-lowest">
                                                <Mail
                                                    className="h-4 w-4 shrink-0 text-muted"
                                                    aria-hidden="true"
                                                />
                                                <InputField
                                                    id="portal-email"
                                                    type="email"
                                                    autoComplete="email"
                                                    required
                                                    embedded
                                                    value={form.data.email}
                                                    onChange={(event) =>
                                                        form.setData('email', event.target.value)
                                                    }
                                                    placeholder="email@sisarasa.id"
                                                />
                                            </Input>
                                            {form.errors.email && (
                                                <FormControlError>
                                                    <AlertCircle
                                                        className="h-4 w-4 shrink-0"
                                                        aria-hidden="true"
                                                    />
                                                    <FormControlErrorText>
                                                        {form.errors.email}
                                                    </FormControlErrorText>
                                                </FormControlError>
                                            )}
                                        </FormControl>

                                        <FormControl
                                            isRequired
                                            isInvalid={Boolean(form.errors.password)}
                                        >
                                            <FormControlLabel
                                                htmlFor="portal-password"
                                                className="sr-only"
                                            >
                                                <FormControlLabelText>Kata Sandi</FormControlLabelText>
                                            </FormControlLabel>
                                            <Input className="rounded-xl border-outline-variant/80 bg-surface-container-low/60 pr-1 focus-within:border-primary focus-within:bg-surface-container-lowest">
                                                <Lock
                                                    className="h-4 w-4 shrink-0 text-muted"
                                                    aria-hidden="true"
                                                />
                                                <InputField
                                                    id="portal-password"
                                                    type={showPassword ? 'text' : 'password'}
                                                    autoComplete="current-password"
                                                    required
                                                    embedded
                                                    value={form.data.password}
                                                    onChange={(event) =>
                                                        form.setData('password', event.target.value)
                                                    }
                                                    placeholder="Kata sandi"
                                                />
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() => setShowPassword((prev) => !prev)}
                                                    aria-label={
                                                        showPassword
                                                            ? 'Sembunyikan kata sandi'
                                                            : 'Tampilkan kata sandi'
                                                    }
                                                    className="min-h-[36px] min-w-[36px] rounded-lg p-1.5"
                                                >
                                                    {showPassword ? (
                                                        <EyeOff
                                                            className="h-4 w-4"
                                                            aria-hidden="true"
                                                        />
                                                    ) : (
                                                        <Eye
                                                            className="h-4 w-4"
                                                            aria-hidden="true"
                                                        />
                                                    )}
                                                </Button>
                                            </Input>
                                            {form.errors.password && (
                                                <FormControlError>
                                                    <AlertCircle
                                                        className="h-4 w-4 shrink-0"
                                                        aria-hidden="true"
                                                    />
                                                    <FormControlErrorText>
                                                        {form.errors.password}
                                                    </FormControlErrorText>
                                                </FormControlError>
                                            )}
                                        </FormControl>

                                        <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-xs text-on-surface-variant">
                                            <input
                                                type="checkbox"
                                                checked={form.data.remember}
                                                onChange={(event) =>
                                                    form.setData('remember', event.target.checked)
                                                }
                                                className="h-4 w-4 rounded accent-primary"
                                            />
                                            <Text as="span" size="xs" muted>
                                                Ingat sesi login di browser ini
                                            </Text>
                                        </label>

                                        <Button
                                            type="submit"
                                            disabled={form.processing}
                                            className="w-full rounded-xl bg-primary text-primary-foreground hover:bg-primary-container"
                                        >
                                            {form.processing && <ButtonSpinner />}
                                            <ButtonText>
                                                {form.processing
                                                    ? 'Memverifikasi...'
                                                    : 'Masuk ke Portal'}
                                            </ButtonText>
                                            {!form.processing && (
                                                <ArrowRight
                                                    className="h-4 w-4"
                                                    aria-hidden="true"
                                                />
                                            )}
                                        </Button>
                                    </VStack>
                                </form>
                            </Box>

                            <VStack space="md" className="mx-auto w-full max-w-[360px]">
                                <Divider />
                                <Text size="xs" muted className="text-center">
                                    Khusus akun Mitra UMKM &amp; Admin terdaftar.
                                </Text>
                            </VStack>
                        </Box>
                    </Box>
                    </Card>
                </main>
            </Box>
        </>
    );
}
