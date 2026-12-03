import {
    tva,
    useStyleContext,
    withStyleContext,
    type VariantProps,
} from '@gluestack-ui/utils/nativewind-utils';
import React, { createContext, useContext, useEffect } from 'react';
import { createPortal } from 'react-dom';

const SCOPE = 'MODAL';

interface ModalState {
    onClose?: () => void;
    closeOnOverlayClick: boolean;
}

const ModalStateContext = createContext<ModalState>({ closeOnOverlayClick: true });

export const modalStyle = tva({
    base: 'fixed inset-0 z-50 flex items-center justify-center p-4',
    variants: {
        size: {
            xs: '',
            sm: '',
            md: '',
            lg: '',
            full: '',
        },
    },
    defaultVariants: {
        size: 'lg',
    },
});

export const modalBackdropStyle = tva({
    base: 'fixed inset-0 bg-on-surface/50',
});

export const modalContentStyle = tva({
    base: 'relative z-10 flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-lowest shadow-lg',
    parentVariants: {
        size: {
            xs: 'max-w-sm',
            sm: 'max-w-md',
            md: 'max-w-lg',
            lg: 'max-w-2xl',
            full: 'max-w-full',
        },
    },
});

export const modalHeaderStyle = tva({
    base: 'flex items-center justify-between border-b border-outline-variant px-6 py-4',
});

export const modalBodyStyle = tva({
    base: 'flex-1 overflow-y-auto px-6 py-5',
});

export const modalFooterStyle = tva({
    base: 'flex items-center justify-end gap-2 border-t border-outline-variant px-6 py-4',
});

export const modalCloseButtonStyle = tva({
    base: 'inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-on-surface-variant transition-colors hover:bg-surface-container-high focus-visible:outline-2 focus-visible:outline-primary',
});

const ModalRoot = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
    function ModalRoot(props, ref) {
        return <div ref={ref} {...props} />;
    },
);

const StyledModalRoot = withStyleContext(ModalRoot, SCOPE);

type ModalProps = Omit<React.ComponentPropsWithoutRef<typeof StyledModalRoot>, 'context'> &
    VariantProps<typeof modalStyle> & {
        isOpen: boolean;
        onClose?: () => void;
        closeOnOverlayClick?: boolean;
        className?: string;
    };

function Modal({
    isOpen,
    onClose,
    closeOnOverlayClick = true,
    size = 'lg',
    className,
    children,
    ...props
}: ModalProps) {
    useEffect(() => {
        if (!isOpen || !onClose) {
            return;
        }
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onClose();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, onClose]);

    if (!isOpen) {
        return null;
    }

    const node = (
        <ModalStateContext.Provider value={{ onClose, closeOnOverlayClick }}>
            <StyledModalRoot
                context={{ size }}
                className={modalStyle({ size, class: className })}
                {...props}
            >
                {children}
            </StyledModalRoot>
        </ModalStateContext.Provider>
    );

    if (typeof document !== 'undefined') {
        return createPortal(node, document.body);
    }
    return node;
}

const ModalBackdrop = React.forwardRef<
    HTMLDivElement,
    React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof modalBackdropStyle>
>(function ModalBackdrop({ className, onClick, ...props }, ref) {
    const { onClose, closeOnOverlayClick } = useContext(ModalStateContext);
    return (
        <div
            ref={ref}
            aria-hidden="true"
            onClick={(event) => {
                onClick?.(event);
                if (closeOnOverlayClick) {
                    onClose?.();
                }
            }}
            className={modalBackdropStyle({ class: className })}
            {...props}
        />
    );
});

const ModalContent = React.forwardRef<
    HTMLDivElement,
    React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof modalContentStyle>
>(function ModalContent({ className, ...props }, ref) {
    const parent = useStyleContext(SCOPE);
    return (
        <div
            ref={ref}
            role="dialog"
            aria-modal="true"
            className={modalContentStyle({
                parentVariants: { size: parent?.size },
                class: className,
            })}
            {...props}
        />
    );
});

const ModalHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
    function ModalHeader({ className, ...props }, ref) {
        return <div ref={ref} className={modalHeaderStyle({ class: className })} {...props} />;
    },
);

const ModalBody = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
    function ModalBody({ className, ...props }, ref) {
        return <div ref={ref} className={modalBodyStyle({ class: className })} {...props} />;
    },
);

const ModalFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
    function ModalFooter({ className, ...props }, ref) {
        return <div ref={ref} className={modalFooterStyle({ class: className })} {...props} />;
    },
);

const ModalCloseButton = React.forwardRef<
    HTMLButtonElement,
    React.ButtonHTMLAttributes<HTMLButtonElement>
>(function ModalCloseButton({ type = 'button', className, onClick, ...props }, ref) {
    const { onClose } = useContext(ModalStateContext);
    return (
        <button
            ref={ref}
            type={type}
            onClick={(event) => {
                onClick?.(event);
                onClose?.();
            }}
            className={modalCloseButtonStyle({ class: className })}
            {...props}
        />
    );
});

Modal.displayName = 'Modal';
ModalBackdrop.displayName = 'ModalBackdrop';
ModalContent.displayName = 'ModalContent';
ModalHeader.displayName = 'ModalHeader';
ModalBody.displayName = 'ModalBody';
ModalFooter.displayName = 'ModalFooter';
ModalCloseButton.displayName = 'ModalCloseButton';

export {
    Modal,
    ModalBackdrop,
    ModalBody,
    ModalCloseButton,
    ModalContent,
    ModalFooter,
    ModalHeader,
};
