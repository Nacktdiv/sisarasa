import { Head, useForm, usePage } from '@inertiajs/react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
    Alert,
    AlertText,
    Box,
    Button,
    ButtonSpinner,
    ButtonText,
    Card,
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
            <Box className="flex min-h-screen flex-col justify-center bg-surface px-4 py-10 text-on-surface sm:px-6">
                <main className="mx-auto w-full max-w-md">
                    <VStack space="2xl">
                        <HStack space="md">
                            <img
                                src="/images/sisarasa-logo.png"
                                alt="Logo SisaRasa"
                                className="h-12 w-12 shrink-0 rounded-full object-cover shadow-xs"
                            />
                            <VStack space="xs">
                                <Heading as="h1" size="xl" className="text-primary">
                                    Portal SisaRasa
                                </Heading>
                                <Text size="xs" muted>
                                    Operasional Mitra UMKM &amp; Verifikasi Admin
                                </Text>
                            </VStack>
                        </HStack>

                        {flashSuccess && (
                            <Alert variant="success">
                                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                                <AlertText>{flashSuccess}</AlertText>
                            </Alert>
                        )}

                        {flashError && (
                            <Alert variant="destructive">
                                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                                <AlertText>{flashError}</AlertText>
                            </Alert>
                        )}

                        <Card as="section" className="p-6 shadow-sm sm:p-7">
                            <VStack space="xs">
                                <Heading as="h2" size="lg">
                                    Masuk ke Dashboard
                                </Heading>
                                <Text size="sm" muted>
                                    Gunakan akun mitra atau admin terdaftar.
                                </Text>
                            </VStack>

                            <form onSubmit={handleSubmit} className="mt-5">
                                <VStack space="lg">
                                    <FormControl isRequired isInvalid={Boolean(form.errors.email)}>
                                        <FormControlLabel htmlFor="portal-email">
                                            <FormControlLabelText>Email Akun</FormControlLabelText>
                                        </FormControlLabel>
                                        <InputField
                                            id="portal-email"
                                            type="email"
                                            autoComplete="email"
                                            required
                                            value={form.data.email}
                                            onChange={(event) => form.setData('email', event.target.value)}
                                            placeholder="email@sisarasa.id"
                                        />
                                        {form.errors.email && (
                                            <FormControlError>
                                                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                                                <FormControlErrorText>{form.errors.email}</FormControlErrorText>
                                            </FormControlError>
                                        )}
                                    </FormControl>

                                    <FormControl isRequired isInvalid={Boolean(form.errors.password)}>
                                        <FormControlLabel htmlFor="portal-password">
                                            <FormControlLabelText>Kata Sandi</FormControlLabelText>
                                        </FormControlLabel>
                                        <Input className="pr-1">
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
                                                placeholder="Masukkan kata sandi"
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
                                                className="min-h-[38px] min-w-[38px] rounded-lg p-1.5"
                                            >
                                                {showPassword ? (
                                                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                                                ) : (
                                                    <Eye className="h-4 w-4" aria-hidden="true" />
                                                )}
                                            </Button>
                                        </Input>
                                        {form.errors.password && (
                                            <FormControlError>
                                                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                                                <FormControlErrorText>
                                                    {form.errors.password}
                                                </FormControlErrorText>
                                            </FormControlError>
                                        )}
                                    </FormControl>

                                    <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl px-1 text-sm text-on-surface-variant">
                                        <input
                                            type="checkbox"
                                            checked={form.data.remember}
                                            onChange={(event) =>
                                                form.setData('remember', event.target.checked)
                                            }
                                            className="h-4 w-4 accent-primary"
                                        />
                                        <Text as="span" size="sm" muted>
                                            Ingat sesi login di browser ini
                                        </Text>
                                    </label>

                                    <Button type="submit" disabled={form.processing} className="w-full">
                                        {form.processing ? (
                                            <ButtonSpinner />
                                        ) : (
                                            <Lock className="h-4 w-4" aria-hidden="true" />
                                        )}
                                        <ButtonText>
                                            {form.processing ? 'Memverifikasi...' : 'Masuk ke Portal'}
                                        </ButtonText>
                                    </Button>
                                </VStack>
                            </form>
                        </Card>
                    </VStack>
                </main>
            </Box>
        </>
    );
}
