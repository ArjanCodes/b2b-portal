"use client";

import { DataTable, DataTableSearch } from "@/components/ui/data-table";
import { columns } from "./columns";

export type TableLearner = {
  id: string;
  name: string;
  email: string;
};

export function Learners({ data }: { data: TableLearner[] }) {
  return (
    <DataTable
      columns={columns}
      data={data}
      getRowId={(row) => row.id}
      initialSorting={[{ id: "name", desc: false }]}
      rowClassName="h-12"
      emptyState="No learners found."
      toolbar={(table) => (
        <DataTableSearch table={table} placeholder="Filter by name, email..." />
      )}
    />
  );
}
