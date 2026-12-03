import {
    tva,
    useStyleContext,
    withStyleContext,
    type VariantProps,
} from '@gluestack-ui/utils/nativewind-utils';
import React from 'react';

const SCOPE = 'ALERT';

const AlertRoot = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
    function AlertRoot({ role = 'status', ...props }, ref) {
        return <div ref={ref} role={role} {...props} />;
    },
);

const StyledAlertRoot = withStyleContext(AlertRoot, SCOPE);

export const alertStyle = tva({
    base: 'flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium',
    variants: {
        variant: {
            default: 'border-outline-variant bg-surface-container-lowest text-on-surface',
            success: 'border-secondary/30 bg-secondary-container text-on-secondary-container',
            warning: 'border-tertiary/30 bg-tertiary-fixed text-on-tertiary-fixed-variant',
            destructive: 'border-error/30 bg-error-container text-on-error-container',
        },
    },
    defaultVariants: {
        variant: 'default',
    },
});

const alertTextStyle = tva({
    base: 'flex-1 text-sm font-medium leading-relaxed',
    parentVariants: {
        variant: {
            default: 'text-on-surface',
            success: 'text-on-secondary-container',
            warning: 'text-on-tertiary-fixed-variant',
            destructive: 'text-on-error-container',
        },
    },
});

type AlertProps = Omit<React.ComponentPropsWithoutRef<typeof StyledAlertRoot>, 'context'> &
    VariantProps<typeof alertStyle> & {
        className?: string;
    };

const Alert = React.forwardRef<React.ComponentRef<typeof StyledAlertRoot>, AlertProps>(function Alert(
    { className, variant = 'default', role, children, ...props },
    ref,
) {
    const resolvedRole = role ?? (variant === 'destructive' ? 'alert' : 'status');
    return (
        <StyledAlertRoot
            ref={ref}
            role={resolvedRole}
            context={{ variant }}
            className={alertStyle({ variant, class: className })}
            {...props}
        >
            {children}
        </StyledAlertRoot>
    );
});

type AlertTextProps = React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof alertTextStyle>;

const AlertText = React.forwardRef<HTMLSpanElement, AlertTextProps>(function AlertText(
    { className, variant, ...props },
    ref,
) {
    const parent = useStyleContext(SCOPE);
    return (
        <span
            ref={ref}
            className={alertTextStyle({
                parentVariants: { variant: parent?.variant },
                variant,
                class: className,
            })}
            {...props}
        />
    );
});

Alert.displayName = 'Alert';
AlertText.displayName = 'AlertText';

export { Alert, AlertText };
