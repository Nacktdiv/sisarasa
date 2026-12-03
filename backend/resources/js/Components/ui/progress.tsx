import { createProgress } from '@gluestack-ui/core/progress/creator';
import {
    tva,
    useStyleContext,
    withStyleContext,
    type VariantProps,
} from '@gluestack-ui/utils/nativewind-utils';
import React from 'react';

const SCOPE = 'PROGRESS';

function flattenStyle(style: unknown): React.CSSProperties | undefined {
    if (!style) {
        return undefined;
    }
    if (Array.isArray(style)) {
        return Object.assign({}, ...style.filter(Boolean));
    }
    return style as React.CSSProperties;
}

const ProgressRoot = React.forwardRef<
    HTMLDivElement,
    React.HTMLAttributes<HTMLDivElement> & { accessible?: boolean; valueWidth?: number; valueHeight?: number }
>(function ProgressRoot({ accessible: _accessible, valueWidth: _vw, valueHeight: _vh, style, ...props }, ref) {
    return <div ref={ref} style={flattenStyle(style)} {...props} />;
});

const StyledProgressRoot = withStyleContext(ProgressRoot, SCOPE);

const ProgressTrackElement = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
    function ProgressTrackElement({ style, ...props }, ref) {
        return <div ref={ref} style={flattenStyle(style)} {...props} />;
    },
);

const UIProgress = createProgress({
    Root: StyledProgressRoot,
    FilledTrack: ProgressTrackElement,
});

export const progressStyle = tva({
    base: 'w-full overflow-hidden rounded-full bg-surface-container',
    variants: {
        size: {
            xs: 'h-1',
            sm: 'h-2',
            md: 'h-2.5',
            lg: 'h-3.5',
        },
    },
    defaultVariants: {
        size: 'md',
    },
});

export const progressFilledTrackStyle = tva({
    base: 'rounded-full transition-all',
    variants: {
        tone: {
            primary: 'bg-primary',
            secondary: 'bg-secondary',
            tertiary: 'bg-tertiary',
            destructive: 'bg-error',
        },
    },
    defaultVariants: {
        tone: 'primary',
    },
});

type ProgressProps = Omit<React.ComponentPropsWithoutRef<typeof UIProgress>, 'context'> &
    VariantProps<typeof progressStyle> & {
        value?: number;
        min?: number;
        max?: number;
        className?: string;
    };

const Progress = React.forwardRef<React.ComponentRef<typeof UIProgress>, ProgressProps>(
    function Progress({ className, size = 'md', value = 0, min = 0, max = 100, ...props }, ref) {
        return (
            <UIProgress
                ref={ref}
                value={value}
                min={min}
                max={max}
                context={{ size }}
                className={progressStyle({ size, class: className })}
                {...props}
            />
        );
    },
);

type ProgressFilledTrackProps = React.HTMLAttributes<HTMLDivElement> &
    VariantProps<typeof progressFilledTrackStyle>;

const ProgressFilledTrack = React.forwardRef<
    React.ComponentRef<typeof UIProgress.FilledTrack>,
    ProgressFilledTrackProps
>(function ProgressFilledTrack({ className, tone = 'primary', ...props }, ref) {
    const parent = useStyleContext(SCOPE);
    return (
        <UIProgress.FilledTrack
            ref={ref}
            className={progressFilledTrackStyle({
                tone,
                class: `${parent?.size ? '' : ''}${className ?? ''}`.trim(),
            })}
            {...props}
        />
    );
});

Progress.displayName = 'Progress';
ProgressFilledTrack.displayName = 'ProgressFilledTrack';

export { Progress, ProgressFilledTrack };
