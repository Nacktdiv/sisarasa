import { tva, type VariantProps } from '@gluestack-ui/utils/nativewind-utils';
import React from 'react';

export const textStyle = tva({
    base: 'font-sans text-on-surface',
    variants: {
        size: {
            '2xs': 'text-[10px]',
            xs: 'text-xs',
            sm: 'text-sm',
            md: 'text-base',
            lg: 'text-lg',
            xl: 'text-xl',
            '2xl': 'text-2xl',
        },
        bold: {
            true: 'font-bold',
        },
        muted: {
            true: 'text-on-surface-variant',
        },
        isTruncated: {
            true: 'truncate',
        },
    },
    defaultVariants: {
        size: 'sm',
    },
});

type TextProps = React.HTMLAttributes<HTMLElement> &
    VariantProps<typeof textStyle> & {
        as?: 'p' | 'span' | 'div' | 'label';
    };

const Text = React.forwardRef<HTMLElement, TextProps>(function Text(
    { as = 'p', size = 'sm', bold, muted, isTruncated, className, ...props },
    ref,
) {
    const Component = as as React.ElementType;
    return (
        <Component
            ref={ref}
            className={textStyle({ size, bold, muted, isTruncated, class: className })}
            {...props}
        />
    );
});

Text.displayName = 'Text';

export { Text };
