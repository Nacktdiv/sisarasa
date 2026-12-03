import { tva, type VariantProps } from '@gluestack-ui/utils/nativewind-utils';
import React from 'react';

export const hstackStyle = tva({
    base: 'flex flex-row items-center',
    variants: {
        space: {
            xs: 'gap-1',
            sm: 'gap-2',
            md: 'gap-3',
            lg: 'gap-4',
            xl: 'gap-5',
            '2xl': 'gap-6',
        },
        reversed: {
            true: 'flex-row-reverse',
        },
    },
});

const HStack = React.forwardRef<
    HTMLDivElement,
    React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof hstackStyle>
>(function HStack({ className, space, reversed, ...props }, ref) {
    return <div ref={ref} className={hstackStyle({ space, reversed, class: className })} {...props} />;
});

HStack.displayName = 'HStack';

export { HStack };
