"use client";

import type Stripe from "stripe";
import { DataTable } from "@/components/ui/data-table";
import { columns } from "./columns";

export function InvoicesTable({ data }: { data: Stripe.Invoice[] }) {
  return (
    <DataTable
      columns={columns}
      data={data}
      initialSorting={[{ id: "created", desc: false }]}
      rowClassName="h-12"
      emptyState="No invoices found"
    />
  );
}
