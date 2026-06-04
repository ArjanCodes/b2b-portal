"use client";

import { DataTable, DataTableSearch } from "@/components/ui/data-table";
import { columns } from "./columns";

export type TableInvoice = {
  id: string;
  number: string;
  status: string;
  dueDate: number;
};

export function Invoices({ data }: { data: TableInvoice[] }) {
  return (
    <DataTable
      columns={columns}
      data={data}
      getRowId={(row) => row.id}
      rowClassName="h-12"
      emptyState="No invoices found."
      onRowClick={(invoice) =>
        window.open(
          `https://dashboard.stripe.com/${process.env.NEXT_PUBLIC_STRIPE_ACCOUNT_ID}/invoices/${invoice.id}`,
          "_blank",
        )
      }
      toolbar={(table) => (
        <DataTableSearch
          table={table}
          placeholder="Filter by invoice number, status..."
        />
      )}
    />
  );
}
