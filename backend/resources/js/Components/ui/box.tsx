import { tva, type VariantProps } from '@gluestack-ui/utils/nativewind-utils';
import React from 'react';

export const boxStyle = tva({
    base: '',
});

const Box = React.forwardRef<
    HTMLDivElement,
    React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof boxStyle>
>(function Box({ className, ...props }, ref) {
    return <div ref={ref} className={boxStyle({ class: className })} {...props} />;
});

Box.displayName = 'Box';

export { Box };
