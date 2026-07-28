"use client";

import { DataTable, DataTableSearch } from "@/components/ui/data-table";
import type { QuoteView } from "@/features/quotes/core";
import { columns } from "./columns";

export type TableQuote = QuoteView & { organizationId: string };

export function QuotesTable({ data }: { data: TableQuote[] }) {
  return (
    <DataTable
      columns={columns}
      data={data}
      getRowId={(row) => row.id}
      rowClassName="h-12"
      emptyState="No quotes found."
      toolbar={(table) => (
        <DataTableSearch
          table={table}
          placeholder="Filter by quote number, status..."
        />
      )}
    />
  );
}
