import { tva, type VariantProps } from '@gluestack-ui/utils/nativewind-utils';
import React from 'react';

export const inputStyle = tva({
    base: 'flex min-h-[44px] w-full items-center gap-2 rounded-xl border border-outline-variant bg-surface-container-low px-3.5 transition-colors focus-within:border-primary focus-within:bg-surface-container-lowest',
});

export const inputFieldStyle = tva({
    base: 'min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-sm text-on-surface placeholder:text-muted focus:border-primary focus:bg-surface-container-lowest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60',
    variants: {
        embedded: {
            true: 'min-h-0 flex-1 border-0 bg-transparent px-0 py-2 focus:bg-transparent focus-visible:outline-none',
            false: '',
        },
    },
    defaultVariants: {
        embedded: false,
    },
});

export const textareaStyle = tva({
    base: 'min-h-[96px] w-full rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-sm text-on-surface placeholder:text-muted focus:border-primary focus:bg-surface-container-lowest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60',
});

export const selectStyle = tva({
    base: 'min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-sm text-on-surface focus:border-primary focus:bg-surface-container-lowest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60',
});

const Input = React.forwardRef<
    HTMLDivElement,
    React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof inputStyle>
>(function Input({ className, ...props }, ref) {
    return <div ref={ref} className={inputStyle({ class: className })} {...props} />;
});

const InputField = React.forwardRef<
    HTMLInputElement,
    React.InputHTMLAttributes<HTMLInputElement> & VariantProps<typeof inputFieldStyle>
>(function InputField({ className, embedded = false, ...props }, ref) {
    return (
        <input ref={ref} className={inputFieldStyle({ embedded, class: className })} {...props} />
    );
});

const Textarea = React.forwardRef<
    HTMLTextAreaElement,
    React.TextareaHTMLAttributes<HTMLTextAreaElement> & VariantProps<typeof textareaStyle>
>(function Textarea({ className, ...props }, ref) {
    return <textarea ref={ref} className={textareaStyle({ class: className })} {...props} />;
});

const Select = React.forwardRef<
    HTMLSelectElement,
    React.SelectHTMLAttributes<HTMLSelectElement> & VariantProps<typeof selectStyle>
>(function Select({ className, ...props }, ref) {
    return <select ref={ref} className={selectStyle({ class: className })} {...props} />;
});

Input.displayName = 'Input';
InputField.displayName = 'InputField';
Textarea.displayName = 'Textarea';
Select.displayName = 'Select';

export { Input, InputField, Select, Textarea };
