import { createInertiaApp } from '@inertiajs/react';
import type { ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import { GluestackUIProvider } from '@/Components/ui';

const appName = import.meta.env.VITE_APP_NAME || 'SisaRasa';

interface PageModule {
    default: ComponentType<Record<string, unknown>>;
}

createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    resolve: (name) => {
        const pages = import.meta.glob<PageModule>('./Pages/**/*.tsx', {
            eager: true,
        });
        const page = pages[`./Pages/${name}.tsx`];
        if (!page) {
            throw new Error(`Inertia page not found: ./Pages/${name}.tsx`);
        }
        return page;
    },
    setup({ el, App, props }) {
        createRoot(el).render(
            <GluestackUIProvider>
                <App {...props} />
            </GluestackUIProvider>,
        );
    },
    progress: {
        color: '#9E432A',
    },
});
