"use client";

import { ChevronDownIcon } from "@radix-ui/react-icons";
import {
  type ColumnDef,
  type ColumnFiltersState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type RowData,
  type SortingState,
  type Table as TableInstance,
  useReactTable,
  type VisibilityState,
} from "@tanstack/react-table";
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

declare module "@tanstack/react-table" {
  interface ColumnMeta<TData extends RowData, TValue> {
    width?: string;
  }
}

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  /** Bespoke toolbar (filters, column-visibility, selection actions); receives the table instance. */
  toolbar?: (table: TableInstance<TData>) => React.ReactNode;
  /** Rendered inside the card above the header row, e.g. a bulk-action bar. */
  banner?: (table: TableInstance<TData>) => React.ReactNode;
  /** Rendered in place of the rows when there are none. Defaults to "No results." */
  emptyState?: React.ReactNode;
  initialSorting?: SortingState;
  initialColumnVisibility?: VisibilityState;
  /** Stable row id (enables selection that survives re-sorts/filters). */
  getRowId?: (row: TData) => string;
  /** Rows that return false cannot be selected, individually or via select-all. */
  enableRowSelection?: (row: TData) => boolean;
  onRowClick?: (row: TData) => void;
  /** Turns each row into a link: one focus stop per row, middle-click opens a new tab. */
  getRowHref?: (row: TData) => string;
  /** Extra classes for each body row (e.g. "h-12", "cursor-pointer"). */
  rowClassName?: string;
  /** Noun for the row count in the footer, e.g. "organizations". */
  countLabel?: string;
  /** Extra classes for the table element, e.g. "table-fixed". */
  tableClassName?: string;
  variant?: "card" | "flat";
}

/**
 * The shared tanstack-table skeleton: state wiring, header/body rendering, and
 * pagination. Per-table differences (filters, column toggles, selection actions,
 * row navigation) are passed in rather than re-implemented, so every table reads
 * as `columns + data + the bits that actually differ`.
 */
export function DataTable<TData, TValue>({
  columns,
  data,
  toolbar,
  banner,
  emptyState = "No results.",
  initialSorting = [],
  initialColumnVisibility = {},
  getRowId,
  enableRowSelection,
  onRowClick,
  getRowHref,
  rowClassName,
  countLabel,
  tableClassName,
  variant = "card",
}: DataTableProps<TData, TValue>) {
  const flat = variant === "flat";

  const [sorting, setSorting] = React.useState<SortingState>(initialSorting);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    [],
  );
  const [columnVisibility, setColumnVisibility] =
    React.useState<VisibilityState>(initialColumnVisibility);
  const [rowSelection, setRowSelection] = React.useState({});

  const table = useReactTable({
    data,
    columns,
    getRowId,
    enableRowSelection: enableRowSelection
      ? (row) => enableRowSelection(row.original)
      : undefined,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    initialState: { pagination: { pageSize: 10 } },
    state: { sorting, columnFilters, columnVisibility, rowSelection },
  });

  return (
    <div className="w-full">
      {toolbar ? <div className="pb-4">{toolbar(table)}</div> : null}
      <div
        className={cn(
          !flat && "overflow-hidden rounded-xl border bg-card",
          flat &&
            "[&_tbody_tr]:border-border/60 [&_tr>*:first-child]:pl-0 [&_tr>*:last-child]:pr-0",
        )}
      >
        {banner?.(table)}
        <Table className={tableClassName}>
          <TableHeader
            className={cn(
              flat &&
                "[&_th]:text-[12.5px] [&_th_button]:text-[12.5px] [&_th_button]:font-medium",
            )}
          >
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead
                    key={header.id}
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
                  className={cn(
                    onRowClick && "cursor-pointer",
                    getRowHref && "relative",
                    rowClassName,
                  )}
                  onClick={
                    onRowClick ? () => onRowClick(row.original) : undefined
                  }
                >
                  {row.getVisibleCells().map((cell, index) => {
                    const content = flexRender(
                      cell.column.columnDef.cell,
                      cell.getContext(),
                    );

                    return (
                      <TableCell key={cell.id}>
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
        <div className={cn("border-t py-2.5", !flat && "px-4")}>
          <DataTablePagination table={table} countLabel={countLabel} />
        </div>
      </div>
    </div>
  );
}

/** Global free-text filter input — the recurring "Filter by ..." search box. */
export function DataTableSearch<TData>({
  table,
  placeholder = "Filter...",
  className,
  disabled,
}: {
  table: TableInstance<TData>;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <Input
      placeholder={placeholder}
      value={table.getState().globalFilter ?? ""}
      onChange={(event) =>
        table.setGlobalFilter(event.target.value || undefined)
      }
      disabled={disabled}
      className={cn("h-9 max-w-sm rounded-lg", className)}
    />
  );
}

/** Column-visibility dropdown ("Columns ▾" with a checkbox per hideable column). */
export function DataTableViewOptions<TData>({
  table,
}: {
  table: TableInstance<TData>;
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
