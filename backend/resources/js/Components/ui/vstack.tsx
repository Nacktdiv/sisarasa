import { tva, type VariantProps } from '@gluestack-ui/utils/nativewind-utils';
import React from 'react';

export const vstackStyle = tva({
    base: 'flex flex-col',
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
            true: 'flex-col-reverse',
        },
    },
});

const VStack = React.forwardRef<
    HTMLDivElement,
    React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof vstackStyle>
>(function VStack({ className, space, reversed, ...props }, ref) {
    return <div ref={ref} className={vstackStyle({ space, reversed, class: className })} {...props} />;
});

VStack.displayName = 'VStack';

export { VStack };
