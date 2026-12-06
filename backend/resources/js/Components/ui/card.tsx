import { tva, type VariantProps } from '@gluestack-ui/utils/nativewind-utils';
import React from 'react';

export const cardStyle = tva({
    base: 'rounded-2xl border',
    variants: {
        variant: {
            default: 'border-outline-variant bg-surface-container-lowest',
            subtle: 'border-outline-variant bg-surface-container-low',
            danger: 'border-error/30 bg-error-container',
            success: 'border-secondary/30 bg-secondary-container',
            
        },
        size: {
            default: 'p-5 sm:p-6',
            sm: 'p-4',
            none: 'p-0',
        },
    },
    defaultVariants: {
        variant: 'default',
        size: 'default',
    },
});

type CardProps = React.HTMLAttributes<HTMLElement> &
    VariantProps<typeof cardStyle> & {
        as?: 'div' | 'section' | 'article';
    };

const Card = React.forwardRef<HTMLDivElement, CardProps>(function Card(
    { as = 'div', className, variant = 'default', size = 'default', ...props },
    ref,
) {
    const Component = as;
    return (
        <Component
            ref={ref as React.Ref<HTMLDivElement>}
            className={cardStyle({ variant, size, class: className })}
            {...props}
        />
    );
});

Card.displayName = 'Card';

export { Card };
