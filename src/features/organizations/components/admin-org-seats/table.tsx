"use client";

import { useParams } from "next/navigation";
import { DataTable } from "@/components/ui/data-table";
import { Input } from "@/components/ui/input";
import { columns } from "./columns";
import { DeleteSeats } from "./delete";

export type Seat = {
  id: string;
  name: string;
  email: string;
  course?: {
    name: string;
    id: string;
  };
  assignedAt: Date | null;
};

export function SeatsTable({ data }: { data: Seat[] }) {
  const { organizationId } = useParams<{
    organizationId: string;
  }>();

  return (
    <DataTable
      columns={columns}
      data={data}
      getRowId={(row) => row.id}
      initialSorting={[{ id: "name", desc: false }]}
      initialColumnVisibility={{
        select: true,
        name: true,
        email: true,
        assignedAt: true,
      }}
      rowClassName="h-12"
      emptyState="No seats found."
      toolbar={(table) => {
        const selectedRows = table.getSelectedRowModel().rows;

        // When rows are selected the toolbar becomes a bulk-action bar; otherwise
        // it's the search box (which filters globally + on the course column).
        if (selectedRows.length > 0) {
          return (
            <div className="flex items-center justify-between rounded-md border px-4 py-2">
              <div>
                <span className="font-semibold">{selectedRows.length}</span>{" "}
                {selectedRows.length > 1 ? "seats" : "seat"} selected
              </div>
              <DeleteSeats
                organizationId={organizationId}
                seats={selectedRows.map((row) => ({
                  id: row.id,
                  courseId: row.original.course?.id ?? "",
                }))}
                onSettled={() => table.resetRowSelection()}
              />
            </div>
          );
        }

        return (
          <Input
            placeholder="Filter by name, email, or course name..."
            value={table.getState().globalFilter ?? ""}
            onChange={(event) => {
              table.setGlobalFilter(event.target.value || undefined);
              table.setColumnFilters([
                { id: "course", value: event.target.value },
              ]);
            }}
            className="max-w-sm"
          />
        );
      }}
    />
  );
}
