import {
    tva,
    useStyleContext,
    withStyleContext,
    type VariantProps,
} from '@gluestack-ui/utils/nativewind-utils';
import React from 'react';

const SCOPE = 'BADGE';

const BadgeRoot = React.forwardRef<HTMLSpanElement, React.HTMLAttributes<HTMLSpanElement>>(
    function BadgeRoot(props, ref) {
        return <span ref={ref} {...props} />;
    },
);

const StyledBadgeRoot = withStyleContext(BadgeRoot, SCOPE);

export const badgeStyle = tva({
    base: 'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold',
    variants: {
        variant: {
            default: 'bg-primary-container text-primary-foreground',
            secondary: 'bg-secondary text-secondary-foreground',
            success: 'bg-secondary-container text-on-secondary-container',
            warning: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
            info: 'bg-primary-fixed text-on-primary-fixed-variant',
            destructive: 'bg-error-container text-on-error-container',
            muted: 'bg-surface-container-high text-on-surface-variant',
            outline: 'border border-outline-variant bg-card text-foreground',
        },
    },
    defaultVariants: {
        variant: 'default',
    },
});

const badgeTextStyle = tva({
    base: 'text-xs font-semibold leading-none',
    parentVariants: {
        variant: {
            default: 'text-primary-foreground',
            secondary: 'text-secondary-foreground',
            success: 'text-on-secondary-container',
            warning: 'text-on-tertiary-fixed-variant',
            info: 'text-on-primary-fixed-variant',
            destructive: 'text-on-error-container',
            muted: 'text-on-surface-variant',
            outline: 'text-foreground',
        },
    },
});

type BadgeProps = Omit<React.ComponentPropsWithoutRef<typeof StyledBadgeRoot>, 'context'> &
    VariantProps<typeof badgeStyle> & {
        className?: string;
    };

const Badge = React.forwardRef<React.ComponentRef<typeof StyledBadgeRoot>, BadgeProps>(function Badge(
    { className, variant = 'default', children, ...props },
    ref,
) {
    return (
        <StyledBadgeRoot
            ref={ref}
            context={{ variant }}
            className={badgeStyle({ variant, class: className })}
            {...props}
        >
            {children}
        </StyledBadgeRoot>
    );
});

type BadgeTextProps = React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeTextStyle>;

const BadgeText = React.forwardRef<HTMLSpanElement, BadgeTextProps>(function BadgeText(
    { className, variant, ...props },
    ref,
) {
    const parent = useStyleContext(SCOPE);
    return (
        <span
            ref={ref}
            className={badgeTextStyle({
                parentVariants: { variant: parent?.variant },
                variant,
                class: className,
            })}
            {...props}
        />
    );
});

Badge.displayName = 'Badge';
BadgeText.displayName = 'BadgeText';

export { Badge, BadgeText };
