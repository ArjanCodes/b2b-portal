"use client";

import {
  ColumnFiltersState,
  RowSelectionState,
  SortingState,
  VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import * as React from "react";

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
import { useParams } from "next/navigation";
import { columns } from "./columns";
import { DeleteSeats } from "./delete";

export type TableSeat = {
  id: string;
  name: string;
  email: string;
  product?: {
    name: string;
    id: string;
  };
  assignedAt: Date | null;
};

export function SeatsTable({ data }: { data: TableSeat[] }) {
  const { organizationId } = useParams<{
    organizationId: string;
  }>();

  const [sorting, setSorting] = React.useState<SortingState>([
    {
      id: "name",
      desc: false,
    },
  ]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    [],
  );
  const [columnVisibility, setColumnVisibility] =
    React.useState<VisibilityState>({
      select: true,
      name: true,
      email: true,
      assignedAt: true,
    });
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});

  const table = useReactTable({
    data,
    columns,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    getRowId: (row) => row.id,
    state: {
      sorting,
      columnFilters,
      columnVisibility,
      rowSelection,
    },
  });

  const selectedRows = table.getState().rowSelection;

  const selectedSeats = React.useMemo(() => {
    return Object.values(table.getSelectedRowModel().rowsById)
      .filter((item) => item.getIsSelected())
      .map((item) => {
        return {
          id: item.id,
          productId: item.original.product?.id ?? "",
        };
      });
  }, [table.getState().rowSelection]);

  return (
    <div className="w-full">
      {selectedRows && Object.keys(selectedRows).length > 0 ? (
        <div className="my-4 flex items-center justify-between rounded-md border px-4 py-2">
          <div>
            <span className="font-semibold">
              {Object.keys(selectedRows).length}
            </span>{" "}
            {Object.keys(selectedRows).length > 1 ? "seats" : "seat"} selected
          </div>
          <DeleteSeats
            organizationId={organizationId}
            seats={selectedSeats}
            onSettled={() => {
              table.resetRowSelection();
            }}
          />
        </div>
      ) : (
        <div className="flex items-center py-6">
          <Input
            placeholder="Filter by name, email, or product name..."
            value={table.getState().globalFilter ?? ""}
            onChange={(event) => {
              table.setGlobalFilter(event.target.value || undefined);
              table.setColumnFilters([
                {
                  id: "product",
                  value: event.target.value,
                },
              ]);
            }}
            className="max-w-sm"
          />
        </div>
      )}

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  return (
                    <TableHead key={header.id}>
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                  className="h-12"
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center"
                >
                  No seats found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <div className="mt-2">
        <DataTablePagination table={table} />
      </div>
    </div>
  );
}
