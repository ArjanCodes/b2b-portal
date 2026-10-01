"use client";

import { DataTable, DataTableSearch } from "@/components/ui/data-table";
import { columns } from "./columns";

export type TableMember = {
  id: string;
  name: string;
  email: string;
  status: "active" | "invited" | "expired";
};

export function MemberTable({ data }: { data: TableMember[] }) {
  return (
    <DataTable
      columns={columns}
      data={data}
      variant="flat"
      rowClassName="h-12"
      emptyState="You haven't assigned any seats yet."
      toolbar={(table) => (
        <DataTableSearch
          table={table}
          placeholder="Filter by name, email, or status..."
        />
      )}
    />
  );
}
