import { OverlayProvider } from '@gluestack-ui/core/overlay/creator';
import { ToastProvider } from '@gluestack-ui/core/toast/creator';
import type { HTMLAttributes, ReactNode } from 'react';

function WebToastView(props: HTMLAttributes<HTMLDivElement>) {
    return <div {...props} />;
}

/**
 * Web Portal gluestack-ui v5 root provider wired to SisaRasa's Warm Artisan tokens.
 */
export function GluestackUIProvider({ children }: { children: ReactNode }) {
    return (
        <OverlayProvider>
            <ToastProvider ViewComponent={WebToastView}>{children}</ToastProvider>
        </OverlayProvider>
    );
}
