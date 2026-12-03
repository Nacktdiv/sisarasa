import { tva, type VariantProps } from '@gluestack-ui/utils/nativewind-utils';
import React from 'react';

export const dividerStyle = tva({
    base: 'bg-outline-variant/70 shrink-0',
    variants: {
        orientation: {
            horizontal: 'h-px w-full',
            vertical: 'h-full w-px',
        },
    },
    defaultVariants: {
        orientation: 'horizontal',
    },
});

const Divider = React.forwardRef<
    HTMLDivElement,
    React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof dividerStyle>
>(function Divider({ className, orientation = 'horizontal', ...props }, ref) {
    return (
        <div
            ref={ref}
            role="separator"
            aria-orientation={orientation}
            className={dividerStyle({ orientation, class: className })}
            {...props}
        />
    );
});

Divider.displayName = 'Divider';

export { Divider };
