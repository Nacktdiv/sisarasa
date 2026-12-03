import { tva } from '@gluestack-ui/utils/nativewind-utils';
import React, { createContext, useContext, useMemo } from 'react';

const TableHeaderContext = createContext<{ isHeaderRow: boolean }>({ isHeaderRow: false });
const TableFooterContext = createContext<{ isFooterRow: boolean }>({ isFooterRow: false });

export const tableStyle = tva({
    base: 'w-full border-collapse text-left text-sm',
});

export const tableHeaderStyle = tva({
    base: '',
});

export const tableBodyStyle = tva({
    base: 'divide-y divide-outline-variant/60',
});

export const tableFooterStyle = tva({
    base: '',
});

export const tableRowStyle = tva({
    base: 'transition-colors',
    variants: {
        isHeaderRow: {
            true: 'border-b border-outline-variant bg-surface-container-low text-xs font-semibold text-muted',
            false: 'hover:bg-surface-container-low/50',
        },
        isFooterRow: {
            true: 'border-t border-outline-variant font-semibold',
        },
    },
});

export const tableHeadStyle = tva({
    base: 'px-3 py-2.5 text-left text-xs font-semibold text-muted',
});

export const tableDataStyle = tva({
    base: 'px-3 py-3 align-top text-sm text-on-surface',
});

export const tableCaptionStyle = tva({
    base: 'caption-bottom px-3 py-2 text-xs text-on-surface-variant',
});

const Table = React.forwardRef<HTMLTableElement, React.ComponentProps<'table'>>(function Table(
    { className, ...props },
    ref,
) {
    return <table ref={ref} className={tableStyle({ class: className })} {...props} />;
});

const TableHeader = React.forwardRef<HTMLTableSectionElement, React.ComponentProps<'thead'>>(
    function TableHeader({ className, ...props }, ref) {
        const value = useMemo(() => ({ isHeaderRow: true }), []);
        return (
            <TableHeaderContext.Provider value={value}>
                <thead ref={ref} className={tableHeaderStyle({ class: className })} {...props} />
            </TableHeaderContext.Provider>
        );
    },
);

const TableBody = React.forwardRef<HTMLTableSectionElement, React.ComponentProps<'tbody'>>(
    function TableBody({ className, ...props }, ref) {
        return <tbody ref={ref} className={tableBodyStyle({ class: className })} {...props} />;
    },
);

const TableFooter = React.forwardRef<HTMLTableSectionElement, React.ComponentProps<'tfoot'>>(
    function TableFooter({ className, ...props }, ref) {
        const value = useMemo(() => ({ isFooterRow: true }), []);
        return (
            <TableFooterContext.Provider value={value}>
                <tfoot ref={ref} className={tableFooterStyle({ class: className })} {...props} />
            </TableFooterContext.Provider>
        );
    },
);

const TableRow = React.forwardRef<HTMLTableRowElement, React.ComponentProps<'tr'>>(function TableRow(
    { className, ...props },
    ref,
) {
    const { isHeaderRow } = useContext(TableHeaderContext);
    const { isFooterRow } = useContext(TableFooterContext);
    return (
        <tr
            ref={ref}
            className={tableRowStyle({ isHeaderRow, isFooterRow, class: className })}
            {...props}
        />
    );
});

const TableHead = React.forwardRef<HTMLTableCellElement, React.ComponentProps<'th'>>(
    function TableHead({ className, ...props }, ref) {
        return <th ref={ref} className={tableHeadStyle({ class: className })} {...props} />;
    },
);

const TableData = React.forwardRef<HTMLTableCellElement, React.ComponentProps<'td'>>(
    function TableData({ className, ...props }, ref) {
        return <td ref={ref} className={tableDataStyle({ class: className })} {...props} />;
    },
);

const TableCaption = React.forwardRef<HTMLTableCaptionElement, React.ComponentProps<'caption'>>(
    function TableCaption({ className, ...props }, ref) {
        return (
            <caption ref={ref} className={tableCaptionStyle({ class: className })} {...props} />
        );
    },
);

Table.displayName = 'Table';
TableHeader.displayName = 'TableHeader';
TableBody.displayName = 'TableBody';
TableFooter.displayName = 'TableFooter';
TableRow.displayName = 'TableRow';
TableHead.displayName = 'TableHead';
TableData.displayName = 'TableData';
TableCaption.displayName = 'TableCaption';

export {
    Table,
    TableBody,
    TableCaption,
    TableData,
    TableFooter,
    TableHead,
    TableHeader,
    TableRow,
};
