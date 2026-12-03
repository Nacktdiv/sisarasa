import { Head, useForm, usePage } from '@inertiajs/react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
    Alert,
    AlertText,
    Button,
    ButtonSpinner,
    ButtonText,
    Card,
    Heading,
    Input,
    InputField,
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
            <div className="flex min-h-screen flex-col justify-center bg-surface px-4 py-10 text-on-surface sm:px-6">
                <main className="mx-auto w-full max-w-md space-y-6">
                    <div className="flex items-center gap-3">
                        <img
                            src="/images/sisarasa-logo.png"
                            alt="Logo SisaRasa"
                            className="h-12 w-12 shrink-0 rounded-full object-cover shadow-xs"
                        />
                        <div>
                            <h1 className="text-xl font-bold tracking-tight text-primary">
                                Portal SisaRasa
                            </h1>
                            <p className="text-xs font-medium text-on-surface-variant">
                                Operasional Mitra UMKM &amp; Verifikasi Admin
                            </p>
                        </div>
                    </div>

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
                        <div className="space-y-1">
                            <Heading as="h2" size="lg">
                                Masuk ke Dashboard
                            </Heading>
                            <p className="text-sm text-on-surface-variant">
                                Gunakan akun mitra atau admin terdaftar. Akun pembeli mengakses lewat aplikasi mobile.
                            </p>
                        </div>

                        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                            <div>
                                <label
                                    htmlFor="portal-email"
                                    className="block text-xs font-semibold text-on-surface-variant"
                                >
                                    Email Akun
                                </label>
                                <InputField
                                    id="portal-email"
                                    type="email"
                                    autoComplete="email"
                                    required
                                    value={form.data.email}
                                    onChange={(event) => form.setData('email', event.target.value)}
                                    placeholder="email@sisarasa.id"
                                    className="mt-1.5"
                                />
                                {form.errors.email && (
                                    <p
                                        role="alert"
                                        className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-error"
                                    >
                                        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                                        <span>{form.errors.email}</span>
                                    </p>
                                )}
                            </div>

                            <div>
                                <label
                                    htmlFor="portal-password"
                                    className="block text-xs font-semibold text-on-surface-variant"
                                >
                                    Kata Sandi
                                </label>
                                <Input className="mt-1.5 pr-1">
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
                                    <p
                                        role="alert"
                                        className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-error"
                                    >
                                        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                                        <span>{form.errors.password}</span>
                                    </p>
                                )}
                            </div>

                            <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl px-1 text-sm text-on-surface-variant">
                                <input
                                    type="checkbox"
                                    checked={form.data.remember}
                                    onChange={(event) =>
                                        form.setData('remember', event.target.checked)
                                    }
                                    className="h-4 w-4 accent-primary"
                                />
                                <span>Ingat sesi login di browser ini</span>
                            </label>

                            <Button
                                type="submit"
                                disabled={form.processing}
                                className="w-full"
                            >
                                {form.processing ? (
                                    <ButtonSpinner />
                                ) : (
                                    <Lock className="h-4 w-4" aria-hidden="true" />
                                )}
                                <ButtonText>
                                    {form.processing ? 'Memverifikasi...' : 'Masuk ke Portal'}
                                </ButtonText>
                            </Button>
                        </form>
                    </Card>
                </main>
            </div>
        </>
    );
}
