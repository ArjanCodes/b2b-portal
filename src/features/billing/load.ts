import { statusArgument } from "@/components/admin/list";
import { toInvoiceView } from "@/features/billing/core";
import type { InvoiceStatusFilter } from "@/features/billing/list";
import { listInvoices } from "@/features/billing/stripe";
import { toListRows } from "@/features/organizations/list-rows";

export const loadInvoicesList = async (filter: {
  status: InvoiceStatusFilter;
  customerId?: string;
}) => {
  const invoices = await listInvoices({
    status: statusArgument(filter.status),
    customerId: filter.customerId,
  });

  return toListRows(invoices.map(toInvoiceView), "invoices");
};

export type InvoiceListRow = Awaited<
  ReturnType<typeof loadInvoicesList>
>[number];
