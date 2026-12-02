import { Head, useForm, usePage } from '@inertiajs/react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react';
import { useState, type FormEvent } from 'react';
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
                        <div
                            role="status"
                            className="flex items-start gap-2.5 rounded-2xl border border-secondary/30 bg-secondary-container px-4 py-3 text-sm font-medium text-on-secondary-container"
                        >
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>{flashSuccess}</span>
                        </div>
                    )}

                    {flashError && (
                        <div
                            role="alert"
                            className="flex items-start gap-2.5 rounded-2xl border border-error/30 bg-error-container px-4 py-3 text-sm font-medium text-on-error-container"
                        >
                            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>{flashError}</span>
                        </div>
                    )}

                    <section className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-6 shadow-sm sm:p-7">
                        <div className="space-y-1">
                            <h2 className="text-lg font-bold text-on-surface">
                                Masuk ke Dashboard
                            </h2>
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
                                <input
                                    id="portal-email"
                                    type="email"
                                    autoComplete="email"
                                    required
                                    value={form.data.email}
                                    onChange={(event) => form.setData('email', event.target.value)}
                                    placeholder="email@sisarasa.id"
                                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-sm text-on-surface placeholder:text-muted focus:border-primary focus:bg-surface-container-lowest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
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
                                <div className="relative mt-1.5">
                                    <input
                                        id="portal-password"
                                        type={showPassword ? 'text' : 'password'}
                                        autoComplete="current-password"
                                        required
                                        value={form.data.password}
                                        onChange={(event) =>
                                            form.setData('password', event.target.value)
                                        }
                                        placeholder="Masukkan kata sandi"
                                        className="min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low py-2.5 pr-12 pl-3.5 text-sm text-on-surface placeholder:text-muted focus:border-primary focus:bg-surface-container-lowest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((prev) => !prev)}
                                        aria-label={
                                            showPassword
                                                ? 'Sembunyikan kata sandi'
                                                : 'Tampilkan kata sandi'
                                        }
                                        className="absolute top-1/2 right-1.5 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-high focus-visible:outline-2 focus-visible:outline-primary"
                                    >
                                        {showPassword ? (
                                            <EyeOff className="h-4 w-4" aria-hidden="true" />
                                        ) : (
                                            <Eye className="h-4 w-4" aria-hidden="true" />
                                        )}
                                    </button>
                                </div>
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

                            <button
                                type="submit"
                                disabled={form.processing}
                                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-primary-container px-5 py-2.5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
                            >
                                <Lock className="h-4 w-4" aria-hidden="true" />
                                <span>{form.processing ? 'Memverifikasi...' : 'Masuk ke Portal'}</span>
                            </button>
                        </form>
                    </section>
                </main>
            </div>
        </>
    );
}
