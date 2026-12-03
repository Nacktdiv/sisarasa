import {
    tva,
    useStyleContext,
    withStyleContext,
    type VariantProps,
} from '@gluestack-ui/utils/nativewind-utils';
import React from 'react';

const SCOPE = 'BUTTON';

const ButtonElement = React.forwardRef<
    HTMLButtonElement,
    React.ButtonHTMLAttributes<HTMLButtonElement>
>(function ButtonElement({ type = 'button', ...props }, ref) {
    return <button ref={ref} type={type} {...props} />;
});

const StyledButtonRoot = withStyleContext(ButtonElement, SCOPE);

export const buttonStyle = tva({
    base: 'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60',
    variants: {
        variant: {
            default: 'bg-primary-container text-primary-foreground hover:bg-primary',
            secondary: 'bg-secondary text-secondary-foreground hover:opacity-90',
            destructive: 'bg-destructive text-destructive-foreground hover:opacity-90',
            outline:
                'border border-outline-variant bg-card text-foreground hover:bg-surface-container',
            ghost: 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface',
            link: 'text-primary underline-offset-4 hover:underline',
        },
        size: {
            default: 'min-h-[44px] px-5 py-2.5 text-sm',
            sm: 'min-h-[36px] px-3.5 py-1.5 text-xs',
            lg: 'min-h-[48px] px-6 py-3 text-sm',
            icon: 'min-h-[44px] min-w-[44px] p-2.5',
        },
    },
    defaultVariants: {
        variant: 'default',
        size: 'default',
    },
});

const buttonTextStyle = tva({
    base: 'font-semibold leading-none',
    parentVariants: {
        variant: {
            default: 'text-primary-foreground',
            secondary: 'text-secondary-foreground',
            destructive: 'text-destructive-foreground',
            outline: 'text-foreground',
            ghost: 'text-on-surface-variant',
            link: 'text-primary',
        },
        size: {
            default: 'text-sm',
            sm: 'text-xs',
            lg: 'text-sm',
            icon: 'text-sm',
        },
    },
});

type ButtonProps = Omit<React.ComponentPropsWithoutRef<typeof StyledButtonRoot>, 'context'> &
    VariantProps<typeof buttonStyle> & {
        className?: string;
    };

const Button = React.forwardRef<React.ComponentRef<typeof StyledButtonRoot>, ButtonProps>(function Button(
    { className, variant = 'default', size = 'default', children, ...props },
    ref,
) {
    return (
        <StyledButtonRoot
            ref={ref}
            context={{ variant, size }}
            className={buttonStyle({ variant, size, class: className })}
            {...props}
        >
            {children}
        </StyledButtonRoot>
    );
});

type ButtonTextProps = React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof buttonTextStyle>;

const ButtonText = React.forwardRef<HTMLSpanElement, ButtonTextProps>(function ButtonText(
    { className, variant, size, ...props },
    ref,
) {
    const parent = useStyleContext(SCOPE);
    return (
        <span
            ref={ref}
            className={buttonTextStyle({
                parentVariants: {
                    variant: parent?.variant,
                    size: parent?.size,
                },
                variant,
                size,
                class: className,
            })}
            {...props}
        />
    );
});

function ButtonSpinner({ className = '' }: { className?: string }) {
    return (
        <span
            aria-hidden="true"
            className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent ${className}`}
        />
    );
}

Button.displayName = 'Button';
ButtonText.displayName = 'ButtonText';
ButtonSpinner.displayName = 'ButtonSpinner';

export { Button, ButtonSpinner, ButtonText };
