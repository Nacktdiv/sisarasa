import {
    createTabs,
    useTabsContext,
    useTabsTriggerContext,
    type TabsListProps as CoreTabsListProps,
    type TabsProps as CoreTabsProps,
    type TabsTriggerProps as CoreTabsTriggerProps,
} from '@gluestack-ui/core/tabs/creator';
import {
    tva,
    useStyleContext,
    withStyleContext,
    type VariantProps,
} from '@gluestack-ui/utils/nativewind-utils';
import React from 'react';

const SCOPE = 'TABS';

function stripRnProps<T extends Record<string, any>>(props: T) {
    const {
        dataSet: _dataSet,
        states: _states,
        onLayout: _onLayout,
        onPress: _onPress,
        onPressIn: _onPressIn,
        onPressOut: _onPressOut,
        ...rest
    } = props;
    return rest;
}

const TabsRootElement = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
    function TabsRootElement(props, ref) {
        return <div ref={ref} {...stripRnProps(props)} />;
    },
);

const TabsListElement = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
    function TabsListElement(props, ref) {
        return <div ref={ref} {...stripRnProps(props)} />;
    },
);

const TabsTriggerButton = React.forwardRef<
    HTMLButtonElement,
    React.ButtonHTMLAttributes<HTMLButtonElement> & {
        onPress?: () => void;
    }
>(function TabsTriggerButton({ type = 'button', onClick, onPress, ...props }, ref) {
    const { contentLayouts } = useTabsContext('TabsTrigger');
    const trigger = useTabsTriggerContext('TabsTrigger');
    const cleanProps = stripRnProps(props);
    const hasPanel = contentLayouts.has(trigger.value);

    return (
        <button
            ref={ref}
            type={type}
            data-value={trigger.value}
            data-selected={trigger.isSelected ? 'true' : 'false'}
            data-disabled={trigger.isDisabled ? 'true' : 'false'}
            data-hover={trigger.isHovered ? 'true' : 'false'}
            aria-controls={hasPanel ? cleanProps['aria-controls'] : undefined}
            onClick={(event) => {
                onClick?.(event);
                onPress?.();
            }}
            {...cleanProps}
        />
    );
});

const TabsTriggerTextElement = React.forwardRef<
    HTMLSpanElement,
    React.HTMLAttributes<HTMLSpanElement>
>(function TabsTriggerTextElement(props, ref) {
    const trigger = useTabsTriggerContext('TabsTriggerText');
    return (
        <span
            ref={ref}
            data-selected={trigger.isSelected ? 'true' : 'false'}
            data-disabled={trigger.isDisabled ? 'true' : 'false'}
            {...stripRnProps(props)}
        />
    );
});

const TabsTriggerIconElement = React.forwardRef<
    SVGSVGElement,
    React.SVGAttributes<SVGSVGElement> & { as?: React.ElementType }
>(function TabsTriggerIconElement({ as: IconComp, ...props }, ref) {
    const trigger = useTabsTriggerContext('TabsTriggerIcon');
    if (!IconComp) {
        return null;
    }
    return (
        <IconComp
            ref={ref}
            aria-hidden="true"
            data-selected={trigger.isSelected ? 'true' : 'false'}
            {...stripRnProps(props)}
        />
    );
});

const TabsContentElement = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
    function TabsContentElement(props, ref) {
        return <div ref={ref} {...stripRnProps(props)} />;
    },
);

const TabsDivElement = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
    function TabsDivElement(props, ref) {
        return <div ref={ref} {...stripRnProps(props)} />;
    },
);

export const tabsStyle = tva({
    base: 'w-full gap-1',
});

export const tabsListStyle = tva({
    base: 'flex gap-1',
    variants: {
        orientation: {
            horizontal: 'flex-row rounded-xl bg-surface-container p-1',
            vertical: 'flex-col',
        },
    },
    defaultVariants: {
        orientation: 'horizontal',
    },
});

export const tabsTriggerStyle = tva({
    base: 'flex min-h-[44px] w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-left text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-40',
    parentVariants: {
        variant: {
            filled: 'rounded-xl text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface data-[selected=true]:bg-primary-container data-[selected=true]:text-on-primary',
            underlined:
                'rounded-r-xl border-l-2 border-transparent text-on-surface-variant hover:border-outline-variant hover:bg-surface-container-high hover:text-on-surface data-[selected=true]:border-primary data-[selected=true]:bg-primary-container data-[selected=true]:text-on-primary',
        },
    },
    defaultVariants: {
        variant: 'filled',
    },
});

const tabsTriggerTextStyle = tva({
    base: 'font-semibold leading-snug text-inherit data-[selected=true]:text-on-primary',
});

const tabsTriggerIconStyle = tva({
    base: 'h-4 w-4 shrink-0 text-inherit data-[selected=true]:text-on-primary',
});

const tabsContentStyle = tva({
    base: 'p-2',
});

const tabsContentWrapperStyle = tva({
    base: 'overflow-hidden rounded-xl',
});

const tabsIndicatorStyle = tva({
    base: 'pointer-events-none',
});

const StyledRoot = withStyleContext(TabsRootElement, SCOPE);

const UITabs = createTabs({
    Root: StyledRoot,
    List: TabsListElement,
    Trigger: TabsTriggerButton,
    Content: TabsContentElement,
    ContentWrapper: TabsDivElement,
    TriggerText: TabsTriggerTextElement,
    TriggerIcon: TabsTriggerIconElement,
    Indicator: TabsDivElement,
});

type TabsProps = Omit<CoreTabsProps, 'className'> &
    VariantProps<typeof tabsStyle> & {
        className?: string;
        variant?: 'filled' | 'underlined';
    };

const Tabs = React.forwardRef<React.ComponentRef<typeof UITabs>, TabsProps>(function Tabs(
    { className, variant = 'filled', ...props },
    ref,
) {
    return (
        <UITabs
            ref={ref}
            {...props}
            context={{ variant }}
            className={tabsStyle({ class: className })}
        />
    );
});

type TabsListProps = Omit<CoreTabsListProps, 'className'> &
    React.HTMLAttributes<HTMLDivElement> & {
        className?: string;
    };

const TabsList = React.forwardRef<React.ComponentRef<typeof UITabs.List>, TabsListProps>(
    function TabsList({ className, children, ...props }, ref) {
        const { orientation } = useTabsContext('TabsList');
        return (
            <UITabs.List
                ref={ref}
                {...props}
                className={tabsListStyle({ orientation, class: className })}
            >
                {children}
            </UITabs.List>
        );
    },
);

type TabsTriggerProps = Omit<CoreTabsTriggerProps, 'className'> & {
    className?: string;
};

const TabsTrigger = React.forwardRef<React.ComponentRef<typeof UITabs.Trigger>, TabsTriggerProps>(
    function TabsTrigger({ className, ...props }, ref) {
        const parent = useStyleContext(SCOPE);
        return (
            <UITabs.Trigger
                ref={ref}
                {...props}
                className={tabsTriggerStyle({
                    parentVariants: { variant: parent?.variant },
                    class: className,
                })}
            />
        );
    },
);

const TabsTriggerText = React.forwardRef<
    React.ComponentRef<typeof UITabs.TriggerText>,
    React.HTMLAttributes<HTMLSpanElement>
>(function TabsTriggerText({ className, ...props }, ref) {
    return (
        <UITabs.TriggerText
            ref={ref}
            {...props}
            className={tabsTriggerTextStyle({ class: className })}
        />
    );
});

const TabsTriggerIcon = React.forwardRef<
    React.ComponentRef<typeof UITabs.TriggerIcon>,
    { as: React.ElementType; className?: string }
>(function TabsTriggerIcon({ className, ...props }, ref) {
    return (
        <UITabs.TriggerIcon
            ref={ref}
            {...props}
            className={tabsTriggerIconStyle({ class: className })}
        />
    );
});

const TabsContent = React.forwardRef<
    React.ComponentRef<typeof UITabs.Content>,
    { value: string; forceMount?: boolean; className?: string; children: React.ReactNode }
>(function TabsContent({ className, ...props }, ref) {
    return (
        <UITabs.Content ref={ref} {...props} className={tabsContentStyle({ class: className })} />
    );
});

const TabsContentWrapper = React.forwardRef<
    React.ComponentRef<typeof UITabs.ContentWrapper>,
    React.HTMLAttributes<HTMLDivElement>
>(function TabsContentWrapper({ className, ...props }, ref) {
    return (
        <UITabs.ContentWrapper
            ref={ref}
            {...props}
            className={tabsContentWrapperStyle({ class: className })}
        />
    );
});

const TabsIndicator = React.forwardRef<
    React.ComponentRef<typeof UITabs.Indicator>,
    React.HTMLAttributes<HTMLDivElement>
>(function TabsIndicator({ className, ...props }, ref) {
    return (
        <UITabs.Indicator
            ref={ref}
            {...props}
            className={tabsIndicatorStyle({ class: className })}
        />
    );
});

Tabs.displayName = 'Tabs';
TabsList.displayName = 'TabsList';
TabsTrigger.displayName = 'TabsTrigger';
TabsTriggerText.displayName = 'TabsTriggerText';
TabsTriggerIcon.displayName = 'TabsTriggerIcon';
TabsContent.displayName = 'TabsContent';
TabsContentWrapper.displayName = 'TabsContentWrapper';
TabsIndicator.displayName = 'TabsIndicator';

export {
    Tabs,
    TabsContent,
    TabsContentWrapper,
    TabsIndicator,
    TabsList,
    TabsTrigger,
    TabsTriggerIcon,
    TabsTriggerText,
};
