import { tva, type VariantProps } from '@gluestack-ui/utils/nativewind-utils';
import React from 'react';

export const headingStyle = tva({
    base: 'font-bold tracking-tight text-on-surface',
    variants: {
        size: {
            xs: 'text-xs',
            sm: 'text-sm',
            md: 'text-base',
            lg: 'text-lg',
            xl: 'text-xl sm:text-2xl',
            '2xl': 'text-2xl sm:text-3xl',
        },
    },
    defaultVariants: {
        size: 'lg',
    },
});

type HeadingProps = React.HTMLAttributes<HTMLHeadingElement> &
    VariantProps<typeof headingStyle> & {
        as?: 'h1' | 'h2' | 'h3' | 'h4';
    };

const Heading = React.forwardRef<HTMLHeadingElement, HeadingProps>(function Heading(
    { as = 'h2', size = 'lg', className, ...props },
    ref,
) {
    const Component = as;
    return <Component ref={ref} className={headingStyle({ size, class: className })} {...props} />;
});

Heading.displayName = 'Heading';

export { Heading };
