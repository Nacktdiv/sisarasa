import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    BarChart3,
    CheckCircle2,
    LayoutDashboard,
    Leaf,
    LogOut,
    Menu,
    MessageSquare,
    Package,
    ShieldCheck,
    X,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import type { SharedPortalProps } from '@/types/portal';

interface PortalLayoutProps {
    title: string;
    sectionLabel?: string;
    children: ReactNode;
    merchantActive?: boolean;
}

const NAV_ITEMS = [
    {
        href: '/',
        label: 'Ringkasan Toko',
        group: 'mitra',
        icon: LayoutDashboard,
    },
    {
        href: '/stok',
        label: 'Kelola Stok Surplus',
        group: 'mitra',
        icon: Package,
    },
    {
        href: '/pesanan',
        label: 'Pesanan & Verifikasi',
        group: 'mitra',
        icon: ShieldCheck,
    },
    {
        href: '/laporan-mitra',
        label: 'Bantuan & Laporan',
        group: 'mitra',
        icon: MessageSquare,
    },
    {
        href: '/kemitraan',
        label: 'Verifikasi Pendaftaran',
        group: 'admin',
        icon: ShieldCheck,
    },
    {
        href: '/analitik',
        label: 'Pantau Interaksi',
        group: 'admin',
        icon: BarChart3,
    },
    {
        href: '/laporan',
        label: 'Feedback & Laporan',
        group: 'admin',
        icon: MessageSquare,
    },
] as const;

export default function PortalLayout({
    title,
    sectionLabel = 'Portal Mitra & Admin',
    children,
    merchantActive,
}: PortalLayoutProps) {
    const { url, props } = usePage<SharedPortalProps>();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [dismissedFlash, setDismissedFlash] = useState<string | null>(null);

    const flashMessage = props.flash?.success || props.flash?.error || null;
    const isErrorFlash = Boolean(props.flash?.error);
    const showFlash = Boolean(flashMessage && flashMessage !== dismissedFlash);

    useEffect(() => {
        setDismissedFlash(null);
    }, [flashMessage]);

    useEffect(() => {
        if (!mobileMenuOpen) {
            return;
        }
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setMobileMenuOpen(false);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [mobileMenuOpen]);

    const currentUser = props.auth?.user ?? null;
    const isAdmin = currentUser?.role === 'admin';
    const currentPath = url.split('?')[0] || '/';

    const renderNavContent = (onNavigate?: () => void) => (
        <div className="flex h-full flex-col justify-between bg-surface-container-low">
            <div>
                <div className="flex h-16 items-center gap-3 border-b border-outline-variant/60 px-5">
                    <img
                        src="/images/sisarasa-logo.png"
                        alt="Logo SisaRasa"
                        className="h-10 w-10 shrink-0 rounded-full object-cover shadow-xs"
                    />
                    <div className="min-w-0">
                        <p className="text-base font-bold tracking-tight text-primary">SisaRasa</p>
                        <p className="truncate text-xs font-medium text-on-surface-variant">
                            {isAdmin ? 'Portal Pengawas Admin' : 'Portal Mitra UMKM'}
                        </p>
                    </div>
                </div>

                {!isAdmin && typeof merchantActive === 'boolean' && (
                    <div className="px-4 pt-4">
                        <div className="flex items-center justify-between rounded-xl border border-outline-variant/60 bg-surface-container px-3 py-2.5">
                            <div className="flex items-center gap-2">
                                <span
                                    className={`h-2.5 w-2.5 rounded-full ${
                                        merchantActive ? 'bg-secondary' : 'bg-outline'
                                    }`}
                                    aria-hidden="true"
                                />
                                <span className="text-xs font-semibold text-on-surface">
                                    {merchantActive ? 'Outlet Buka' : 'Outlet Nonaktif'}
                                </span>
                            </div>
                            <span
                                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                                    merchantActive
                                        ? 'bg-secondary-container text-on-secondary-container'
                                        : 'bg-surface-container-highest text-on-surface-variant'
                                }`}
                            >
                                {merchantActive ? 'Aktif' : 'Tutup'}
                            </span>
                        </div>
                    </div>
                )}

                {!isAdmin && (
                    <div className="px-4 pt-5">
                        <p className="px-2 pb-2 text-xs font-semibold text-muted">Operasional Mitra</p>
                        <nav aria-label="Navigasi Portal Mitra" className="space-y-1">
                            {NAV_ITEMS.filter((item) => item.group === 'mitra').map((item) => {
                                const Icon = item.icon;
                                const active = currentPath === item.href;
                                return (
                                    <Link
                                        key={item.href}
                                        href={item.href}
                                        onClick={onNavigate}
                                        aria-current={active ? 'page' : undefined}
                                        className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                                            active
                                                ? 'bg-primary-container text-on-primary'
                                                : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                                        }`}
                                    >
                                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                                        <span>{item.label}</span>
                                    </Link>
                                );
                            })}
                        </nav>
                    </div>
                )}

                {isAdmin && (
                    <div className="px-4 pt-5">
                        <p className="px-2 pb-2 text-xs font-semibold text-muted">Pengawasan Admin</p>
                        <nav aria-label="Navigasi Super Admin" className="space-y-1">
                            {NAV_ITEMS.filter((item) => item.group === 'admin').map((item) => {
                                const Icon = item.icon;
                                const active = currentPath === item.href;
                                return (
                                    <Link
                                        key={item.href}
                                        href={item.href}
                                        onClick={onNavigate}
                                        aria-current={active ? 'page' : undefined}
                                        className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                                            active
                                                ? 'bg-primary-container text-on-primary'
                                                : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                                        }`}
                                    >
                                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                                        <span>{item.label}</span>
                                    </Link>
                                );
                            })}
                        </nav>
                    </div>
                )}
            </div>

            <div className="space-y-3 border-t border-outline-variant/60 p-4">
                {currentUser && (
                    <div className="rounded-xl border border-outline-variant/70 bg-surface-container-lowest p-3">
                        <p className="truncate text-xs font-bold text-on-surface">
                            {currentUser.name}
                        </p>
                        <p className="mt-0.5 text-[11px] font-medium text-on-surface-variant">
                            {currentUser.role === 'admin' ? 'Super Admin' : 'Mitra UMKM'}
                        </p>
                        <button
                            type="button"
                            onClick={() => {
                                onNavigate?.();
                                router.post('/logout');
                            }}
                            className="mt-2.5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-xs font-semibold text-on-surface transition-colors hover:bg-surface-container-high"
                        >
                            <LogOut className="h-4 w-4 text-primary" aria-hidden="true" />
                            <span>Keluar Portal</span>
                        </button>
                    </div>
                )}

                <div className="flex items-center justify-between rounded-xl bg-secondary-container px-3 py-2.5 text-on-secondary-container">
                    <div className="flex items-center gap-2">
                        <Leaf className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="text-xs font-semibold">Kota Kediri</span>
                    </div>
                    <span className="text-xs font-bold">{props.appEnv}</span>
                </div>
            </div>
        </div>
    );

    return (
        <>
            <Head title={title} />
            <div className="min-h-screen bg-surface text-on-surface">
                {/* Desktop sidebar */}
                <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-outline-variant/70 lg:block">
                    {renderNavContent()}
                </aside>

                {/* Mobile drawer */}
                {mobileMenuOpen && (
                    <div
                        className="fixed inset-0 z-50 flex lg:hidden"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Menu navigasi"
                    >
                        <div
                            className="fixed inset-0 bg-on-surface/40"
                            onClick={() => setMobileMenuOpen(false)}
                            aria-hidden="true"
                        />
                        <div className="relative z-10 h-full w-72 max-w-[85vw] border-r border-outline-variant bg-surface-container-low shadow-lg">
                            <button
                                type="button"
                                onClick={() => setMobileMenuOpen(false)}
                                aria-label="Tutup menu navigasi"
                                className="absolute top-3 right-3 flex h-11 w-11 items-center justify-center rounded-xl text-on-surface-variant hover:bg-surface-container-high"
                            >
                                <X className="h-5 w-5" aria-hidden="true" />
                            </button>
                            {renderNavContent(() => setMobileMenuOpen(false))}
                        </div>
                    </div>
                )}

                <div className="flex min-h-screen flex-col lg:pl-64">
                    <header className="sticky top-0 z-20 border-b border-outline-variant/70 bg-surface/95 backdrop-blur-sm">
                        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
                            <div className="flex min-w-0 items-center gap-3">
                                <button
                                    type="button"
                                    onClick={() => setMobileMenuOpen(true)}
                                    aria-label="Buka menu navigasi"
                                    aria-expanded={mobileMenuOpen}
                                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-high lg:hidden"
                                >
                                    <Menu className="h-5 w-5" aria-hidden="true" />
                                </button>
                                <div className="flex min-w-0 items-center gap-2 text-sm">
                                    <span className="hidden text-xs font-medium text-muted sm:inline">
                                        {sectionLabel}
                                    </span>
                                    <span className="hidden text-outline-variant sm:inline" aria-hidden="true">
                                        /
                                    </span>
                                    <span className="truncate font-bold text-on-surface">{title}</span>
                                </div>
                            </div>

                            <div className="flex items-center gap-2.5">
                                <Link
                                    href="/pesanan"
                                    className="hidden min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-lowest px-3.5 py-1.5 text-xs font-semibold text-on-surface transition-colors hover:bg-surface-container-low sm:inline-flex"
                                >
                                    <ShieldCheck className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
                                    <span>Verifikasi Pesanan</span>
                                </Link>
                                <Link
                                    href="/stok"
                                    className="inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-full bg-primary-container px-4 py-1.5 text-xs font-semibold text-on-primary transition-colors hover:bg-primary"
                                >
                                    <Package className="h-4 w-4" aria-hidden="true" />
                                    <span>Atur Stok</span>
                                </Link>
                            </div>
                        </div>
                    </header>

                    <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
                        {showFlash && flashMessage && (
                            <div
                                role={isErrorFlash ? 'alert' : 'status'}
                                className={`flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-sm ${
                                    isErrorFlash
                                        ? 'border-error/30 bg-error-container text-on-error-container'
                                        : 'border-secondary/30 bg-secondary-container text-on-secondary-container'
                                }`}
                            >
                                <div className="flex items-start gap-2.5">
                                    {isErrorFlash ? (
                                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                                    ) : (
                                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                                    )}
                                    <p className="font-medium">{flashMessage}</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setDismissedFlash(flashMessage)}
                                    aria-label="Tutup notifikasi"
                                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-black/5"
                                >
                                    <X className="h-4 w-4" aria-hidden="true" />
                                </button>
                            </div>
                        )}

                        {children}
                    </main>
                </div>
            </div>
        </>
    );
}
