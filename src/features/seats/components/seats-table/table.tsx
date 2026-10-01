"use client";

import { useMemo } from "react";
import { DataTable, DataTableViewOptions } from "@/components/ui/data-table";
import { Input } from "@/components/ui/input";
import { getColumns } from "./columns";

export type Seat = {
  id: string;
  name: string;
  email: string;

  assignedAt: Date;
  expiresAt: Date | null;
  durationDays: number | null;
};

type Props = {
  data: Seat[];
  courseName: string;
};

export function SeatsTable({ data, courseName }: Props) {
  const columns = useMemo(() => getColumns(courseName), [courseName]);

  return (
    <DataTable
      columns={columns}
      data={data}
      initialSorting={[{ id: "assignedAt", desc: true }]}
      initialColumnVisibility={{
        select: true,
        name: true,
        email: true,
        assignedAt: true,
        expiresAt: true,
      }}
      variant="flat"
      rowClassName="h-12"
      emptyState="You haven't assigned any seats yet."
      toolbar={(table) => (
        <div className="flex items-center">
          <Input
            placeholder="Filter emails..."
            value={(table.getColumn("email")?.getFilterValue() as string) ?? ""}
            onChange={(event) =>
              table.getColumn("email")?.setFilterValue(event.target.value)
            }
            className="max-w-sm"
          />
          <DataTableViewOptions table={table} />
        </div>
      )}
    />
  );
}
