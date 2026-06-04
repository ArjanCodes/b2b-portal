"use client";

import { DataTable, DataTableSearch } from "@/components/ui/data-table";
import { columns } from "./columns";

export type TableUser = {
  id: string;
  organizationId: string;
  isSysAdmin: boolean;
  name: string;
  email: string;
  status: string;
  role: string;
};

export function Users({ data }: { data: TableUser[] }) {
  return (
    <DataTable
      columns={columns}
      data={data}
      getRowId={(row) => row.id}
      initialSorting={[{ id: "name", desc: false }]}
      rowClassName="h-12 hover:bg-background"
      emptyState="No users found."
      toolbar={(table) => (
        <DataTableSearch table={table} placeholder="Filter by name, email..." />
      )}
    />
  );
}
