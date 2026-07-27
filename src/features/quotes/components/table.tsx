"use client";

import type Stripe from "stripe";
import { DataTable, DataTableSearch } from "@/components/ui/data-table";
import type { QuoteStatusLabel } from "@/features/quotes/core";
import { columns } from "./columns";

export type TableQuote = {
  id: string;
  organizationId: string;
  number: string;
  status: Stripe.Quote.Status;
  statusLabel: QuoteStatusLabel;
  /** Amount in cents, formatted in the column cell. */
  amountTotal: number;
  currency: string;
  /** Unix timestamp in seconds, as returned by Stripe. */
  expiresAt: number;
};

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
