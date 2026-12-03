import { tva, type VariantProps } from '@gluestack-ui/utils/nativewind-utils';
import React from 'react';

export const switchStyle = tva({
    base: 'relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60',
    variants: {
        checked: {
            true: 'bg-secondary',
            false: 'bg-outline',
        },
    },
    defaultVariants: {
        checked: false,
    },
});

interface SwitchProps
    extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'value' | 'onChange'>,
        VariantProps<typeof switchStyle> {
    value: boolean;
    onValueChange?: (checked: boolean) => void;
    isDisabled?: boolean;
}

const Switch = React.forwardRef<HTMLButtonElement, SwitchProps>(function Switch(
    { value, onValueChange, isDisabled, disabled, className, onClick, ...props },
    ref,
) {
    const finalDisabled = Boolean(disabled ?? isDisabled);
    return (
        <button
            ref={ref}
            type="button"
            role="switch"
            aria-checked={value}
            disabled={finalDisabled}
            onClick={(event) => {
                onClick?.(event);
                if (!finalDisabled) {
                    onValueChange?.(!value);
                }
            }}
            className={switchStyle({ checked: value, class: className })}
            {...props}
        >
            <span
                aria-hidden="true"
                className={`h-5 w-5 rounded-full bg-surface-container-lowest shadow-xs transition-transform ${
                    value ? 'translate-x-5' : 'translate-x-0'
                }`}
            />
        </button>
    );
});

Switch.displayName = 'Switch';

export { Switch };
