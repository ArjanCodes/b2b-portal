"use client";

import {
  type Column,
  type ColumnDef,
  type ColumnFiltersState,
  type ColumnVisibilityState,
  columnFacetingFeature,
  columnFilteringFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createFacetedRowModel,
  createFacetedUniqueValues,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_arrIncludes,
  filterFn_equals,
  filterFn_includesString,
  filterFn_inDateRange,
  filterFn_inNumberRange,
  filterFn_weakEquals,
  flexRender,
  globalFilteringFeature,
  type RowData,
  type RowSelectionState,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  type SortingState,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  sortFn_text,
  type Table as TableInstance,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { ChevronDownIcon } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { DataTablePagination } from "@/components/ui/pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

type DataTableColumnMeta = {
  width?: string;
  className?: string;
};

// Every table in the app uses this one feature set. Table 9 only knows the
// features and built-in sort and filter functions registered here: the
// "auto" sort and filter of a column picks among the registered ones.
const dataTableFeatures = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  columnFacetingFeature,
  rowSortingFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  columnVisibilityFeature,
  columnSizingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  facetedRowModel: createFacetedRowModel(),
  facetedUniqueValues: createFacetedUniqueValues(),
  filterFns: {
    includesString: filterFn_includesString,
    inNumberRange: filterFn_inNumberRange,
    equals: filterFn_equals,
    arrIncludes: filterFn_arrIncludes,
    inDateRange: filterFn_inDateRange,
    weakEquals: filterFn_weakEquals,
  },
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    datetime: sortFn_datetime,
    text: sortFn_text,
    basic: sortFn_basic,
  },
  columnMeta: {} as DataTableColumnMeta,
});

type DataTableFeatures = typeof dataTableFeatures;

export type DataTableColumnDef<
  TData extends RowData,
  TValue = unknown,
> = ColumnDef<DataTableFeatures, TData, TValue>;
export type DataTableInstance<TData extends RowData> = TableInstance<
  DataTableFeatures,
  TData
>;
export type DataTableColumn<TData extends RowData, TValue = unknown> = Column<
  DataTableFeatures,
  TData,
  TValue
>;

interface DataTableProps<TData extends RowData> {
  columns: DataTableColumnDef<TData>[];
  data: TData[];
  toolbar?: (table: DataTableInstance<TData>) => React.ReactNode;
  banner?: (table: DataTableInstance<TData>) => React.ReactNode;
  emptyState?: React.ReactNode;
  initialSorting?: SortingState;
  initialColumnVisibility?: ColumnVisibilityState;
  getRowId?: (row: TData) => string;
  enableRowSelection?: (row: TData) => boolean;
  getRowHref?: (row: TData) => string;
  rowClassName?: string;
  countLabel?: string;
  tableClassName?: string;
}

export function DataTable<TData extends RowData>({
  columns,
  data,
  toolbar,
  banner,
  emptyState = "No results.",
  initialSorting = [],
  initialColumnVisibility = {},
  getRowId,
  enableRowSelection,
  getRowHref,
  rowClassName,
  countLabel,
  tableClassName,
}: DataTableProps<TData>) {
  const [sorting, setSorting] = React.useState<SortingState>(initialSorting);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    [],
  );
  const [columnVisibility, setColumnVisibility] =
    React.useState<ColumnVisibilityState>(initialColumnVisibility);
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});

  const table = useTable({
    features: dataTableFeatures,
    data,
    columns,
    getRowId,
    // Table 8 searched only the columns whose first value is text or a
    // number; Table 9 searches every accessor column unless told otherwise.
    getColumnCanGlobalFilter: (column) => {
      const value = column.table
        .getCoreRowModel()
        .flatRows[0]?.getValue(column.id);
      return typeof value === "string" || typeof value === "number";
    },
    enableRowSelection: enableRowSelection
      ? (row) => enableRowSelection(row.original)
      : undefined,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    initialState: { pagination: { pageIndex: 0, pageSize: 10 } },
    state: { sorting, columnFilters, columnVisibility, rowSelection },
  });

  return (
    <div className="w-full">
      {toolbar ? <div className="pb-4">{toolbar(table)}</div> : null}
      <div className="overflow-hidden rounded-xl border bg-card">
        {banner?.(table)}
        <Table
          className={cn(
            "[&_td:first-child]:pl-4 [&_td:last-child]:pr-4 [&_th:first-child]:pl-4 [&_th:last-child]:pr-4",
            tableClassName,
          )}
        >
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    className={header.column.columnDef.meta?.className}
                    style={
                      header.column.columnDef.meta?.width
                        ? { width: header.column.columnDef.meta.width }
                        : header.column.columnDef.size
                          ? { width: header.getSize() }
                          : undefined
                    }
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                  className={cn(getRowHref && "relative", rowClassName)}
                >
                  {row.getVisibleCells().map((cell, index) => {
                    const content = flexRender(
                      cell.column.columnDef.cell,
                      cell.getContext(),
                    );

                    return (
                      <TableCell
                        key={cell.id}
                        className={cell.column.columnDef.meta?.className}
                      >
                        {getRowHref && index === 0 ? (
                          <Link
                            href={getRowHref(row.original)}
                            className="outline-hidden after:absolute after:inset-0 focus-visible:after:ring-1 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                          >
                            {content}
                          </Link>
                        ) : (
                          content
                        )}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center"
                >
                  {emptyState}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        {table.getFilteredRowModel().rows.length > 0 ? (
          <div className="border-t px-4 py-2.5">
            <DataTablePagination table={table} countLabel={countLabel} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function DataTableSearch<TData extends RowData>({
  table,
  label,
  placeholder = "Filter...",
  className,
  disabled,
}: {
  table: DataTableInstance<TData>;
  /** The accessible name: the placeholder disappears once someone types. */
  label: string;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <Input
      aria-label={label}
      placeholder={placeholder}
      value={table.atoms.globalFilter.get() ?? ""}
      onChange={(event) =>
        table.setGlobalFilter(event.target.value || undefined)
      }
      disabled={disabled}
      className={cn("h-9 max-w-sm rounded-lg", className)}
    />
  );
}

export function DataTableViewOptions<TData extends RowData>({
  table,
}: {
  table: DataTableInstance<TData>;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="ml-auto">
          Columns <ChevronDownIcon className="ml-2 size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {table
          .getAllColumns()
          .filter((column) => column.getCanHide())
          .map((column) => (
            <DropdownMenuCheckboxItem
              key={column.id}
              className="capitalize"
              checked={column.getIsVisible()}
              onCheckedChange={(value) => column.toggleVisibility(!!value)}
            >
              {column.id.replace(/([A-Z])/g, " $1")}
            </DropdownMenuCheckboxItem>
          ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
