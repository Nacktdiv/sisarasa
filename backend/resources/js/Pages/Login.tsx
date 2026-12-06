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
    FormControl,
    FormControlError,
    FormControlErrorText,
    FormControlLabel,
    FormControlLabelText,
    Heading,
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
            <Head title="Masuk" />
            <main className="grid min-h-screen w-full grid-cols-1 bg-surface-container text-on-surface lg:grid-cols-2">
                {/* Left Full-Height Visual */}
                <Box className="hidden h-screen p-3 lg:sticky lg:top-0 lg:block xl:p-4">
                    <Box className="h-full w-full overflow-hidden rounded-lg border border-outline-variant/60 bg-surface-container">
                        <img
                            src="/images/dump.jpeg"
                            alt="Penyelamatan pangan berlebih SisaRasa"
                            className="h-full w-full object-cover object-[50%_58%]"
                        />
                    </Box>
                </Box>

                {/* Right Full-Height Form Pane */}
                <Box className="flex min-h-screen flex-col items-center justify-between px-6 py-8 sm:px-12 lg:px-16 xl:px-24">
                    <Box className="flex items-center gap-3 text-lg font-semibold text-on-surface">
                        <img
                            src="/images/sisarasa-logo.png"
                            alt="Logo SisaRasa"
                            className="h-14 w-14 shrink-0 rounded-full object-cover shadow-xs"
                        />
                        <div className="min-w-0">
                            <p className="text-lg font-bold tracking-tight text-primary">SisaRasa</p>
                        </div>
                    </Box>

                    <Box className="mx-auto my-auto w-full max-w-lg py-8">
                        <VStack space="xs" className="mb-7">
                            <Heading as="h1" className="text-4xl font-bold tracking-tight">
                                Selamat Datang!
                            </Heading>
                            <Text className='text-md' muted>
                                Masuk dengan akun mitra atau admin Anda.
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
                            <VStack className='gap-8'>
                                <FormControl isRequired isInvalid={Boolean(form.errors.email)}>
                                    <FormControlLabel htmlFor="portal-email" className="sr-only">
                                        <FormControlLabelText>Email</FormControlLabelText>
                                    </FormControlLabel>
                                    <Input className="group h-12 p-4 w-full rounded-lg border-outline-variant bg-surface-container-low focus-within:border-primary focus-within:bg-surface-container-lowest">
                                        <Mail
                                            className="h-4 w-4 shrink-0 text-on-surface-variant transition-colors group-focus-within:text-primary"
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
                                            placeholder="Email"
                                            className="w-full text-base"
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

                                <FormControl isRequired isInvalid={Boolean(form.errors.password)}>
                                    <FormControlLabel
                                        htmlFor="portal-password"
                                        className="sr-only"
                                    >
                                        <FormControlLabelText>Kata Sandi</FormControlLabelText>
                                    </FormControlLabel>
                                    <Input className="group h-12 p-4 rounded-lg border-outline-variant bg-surface-container-low pr-1.5 focus-within:border-primary focus-within:bg-surface-container-lowest">
                                        <Lock
                                            className="h-4 w-4 shrink-0 text-on-surface-variant transition-colors group-focus-within:text-primary"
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
                                            className="w-full text-base"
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
                                                <EyeOff className="h-4 w-4" aria-hidden="true" />
                                            ) : (
                                                <Eye className="h-4 w-4" aria-hidden="true" />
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

                                <label className="flex cursor-pointer items-center gap-2 text-xs text-on-surface-variant">
                                    <input
                                        type="checkbox"
                                        checked={form.data.remember}
                                        onChange={(event) =>
                                            form.setData('remember', event.target.checked)
                                        }
                                        className="h-4 w-4 rounded accent-primary"
                                    />
                                    <Text as="span" size="xs" muted>
                                        Ingat saya
                                    </Text>
                                </label>

                                <Button
                                    type="submit"
                                    disabled={form.processing}
                                    className="h-14 w-full rounded-lg "
                                >
                                    {form.processing && <ButtonSpinner />}
                                    <ButtonText className="text-base">
                                        {form.processing ? 'Memproses...' : 'Masuk'}
                                    </ButtonText>
                                    {!form.processing && (
                                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                                    )}
                                </Button>
                            </VStack>
                        </form>
                    </Box>

                    <Box className="h-10" aria-hidden="true" />
                </Box>
            </main>
        </>
    );
}
