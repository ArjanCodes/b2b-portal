"use client";

import { DataTable, DataTableSearch } from "@/components/ui/data-table";
import { columns } from "./columns";

export type TableInvoice = {
  id: string;
  number: string;
  status: string;
  dueDate: number;
  dashboardUrl: string;
};

export function Invoices({ data }: { data: TableInvoice[] }) {
  return (
    <DataTable
      columns={columns}
      data={data}
      getRowId={(row) => row.id}
      rowClassName="h-12"
      emptyState="No invoices found."
      onRowClick={(invoice) => window.open(invoice.dashboardUrl, "_blank")}
      toolbar={(table) => (
        <DataTableSearch
          table={table}
          placeholder="Filter by invoice number, status..."
        />
      )}
    />
  );
}
