"use client";

import { DataTable } from "@/components/ui/data-table";
import type { InvoiceView } from "@/features/billing/core";
import { columns } from "./columns";

export function InvoicesTable({ data }: { data: InvoiceView[] }) {
  return (
    <DataTable
      columns={columns}
      data={data}
      initialSorting={[{ id: "createdAt", desc: false }]}
      variant="flat"
      rowClassName="h-12"
      emptyState="No invoices found"
    />
  );
}
