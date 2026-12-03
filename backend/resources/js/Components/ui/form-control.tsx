import { tva } from '@gluestack-ui/utils/nativewind-utils';
import React, { createContext, useContext } from 'react';

interface FormControlContextValue {
    isInvalid?: boolean;
    isDisabled?: boolean;
    isRequired?: boolean;
}

const FormControlContext = createContext<FormControlContextValue>({});

export const formControlStyle = tva({
    base: 'flex flex-col gap-1.5',
});

export const formControlLabelStyle = tva({
    base: 'flex items-center gap-1',
});

export const formControlLabelTextStyle = tva({
    base: 'text-xs font-semibold text-on-surface-variant',
});

export const formControlHelperStyle = tva({
    base: 'flex items-center',
});

export const formControlHelperTextStyle = tva({
    base: 'text-xs text-on-surface-variant',
});

export const formControlErrorStyle = tva({
    base: 'flex items-center gap-1.5',
});

export const formControlErrorTextStyle = tva({
    base: 'text-xs font-semibold text-error',
});

interface FormControlProps extends React.HTMLAttributes<HTMLDivElement>, FormControlContextValue {}

const FormControl = React.forwardRef<HTMLDivElement, FormControlProps>(function FormControl(
    { isInvalid, isDisabled, isRequired, className, ...props },
    ref,
) {
    return (
        <FormControlContext.Provider value={{ isInvalid, isDisabled, isRequired }}>
            <div ref={ref} className={formControlStyle({ class: className })} {...props} />
        </FormControlContext.Provider>
    );
});

const FormControlLabel = React.forwardRef<
    HTMLLabelElement,
    React.LabelHTMLAttributes<HTMLLabelElement>
>(function FormControlLabel({ className, ...props }, ref) {
    return (
        <label ref={ref} className={formControlLabelStyle({ class: className })} {...props} />
    );
});

const FormControlLabelText = React.forwardRef<
    HTMLSpanElement,
    React.HTMLAttributes<HTMLSpanElement>
>(function FormControlLabelText({ className, ...props }, ref) {
    const { isRequired } = useContext(FormControlContext);
    return (
        <span ref={ref} className={formControlLabelTextStyle({ class: className })} {...props}>
            {props.children}
            {isRequired ? ' *' : null}
        </span>
    );
});

const FormControlHelper = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
    function FormControlHelper({ className, ...props }, ref) {
        return <div ref={ref} className={formControlHelperStyle({ class: className })} {...props} />;
    },
);

const FormControlHelperText = React.forwardRef<
    HTMLParagraphElement,
    React.HTMLAttributes<HTMLParagraphElement>
>(function FormControlHelperText({ className, ...props }, ref) {
    return <p ref={ref} className={formControlHelperTextStyle({ class: className })} {...props} />;
});

const FormControlError = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
    function FormControlError({ className, role = 'alert', children, ...props }, ref) {
        const { isInvalid } = useContext(FormControlContext);
        if (!isInvalid && !children) {
            return null;
        }
        return (
            <div
                ref={ref}
                role={role}
                className={formControlErrorStyle({ class: className })}
                {...props}
            >
                {children}
            </div>
        );
    },
);

const FormControlErrorText = React.forwardRef<
    HTMLSpanElement,
    React.HTMLAttributes<HTMLSpanElement>
>(function FormControlErrorText({ className, ...props }, ref) {
    return (
        <span ref={ref} className={formControlErrorTextStyle({ class: className })} {...props} />
    );
});

FormControl.displayName = 'FormControl';
FormControlLabel.displayName = 'FormControlLabel';
FormControlLabelText.displayName = 'FormControlLabelText';
FormControlHelper.displayName = 'FormControlHelper';
FormControlHelperText.displayName = 'FormControlHelperText';
FormControlError.displayName = 'FormControlError';
FormControlErrorText.displayName = 'FormControlErrorText';

export {
    FormControl,
    FormControlError,
    FormControlErrorText,
    FormControlHelper,
    FormControlHelperText,
    FormControlLabel,
    FormControlLabelText,
};
