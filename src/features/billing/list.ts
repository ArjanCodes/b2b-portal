import type Stripe from "stripe";
import type { StatusOption } from "@/components/admin/list";

export const INVOICE_STATUS_OPTIONS = [
  { value: "draft", label: "Draft" },
  { value: "open", label: "Open" },
  { value: "paid", label: "Paid" },
  { value: "void", label: "Void" },
  { value: "all", label: "All" },
] as const satisfies readonly StatusOption<
  Stripe.InvoiceListParams.Status | "all"
>[];

export type InvoiceStatusFilter =
  (typeof INVOICE_STATUS_OPTIONS)[number]["value"];

export const INVOICE_STATUS_LABELS = {
  draft: "Draft",
  open: "Open",
  paid: "Paid",
  uncollectible: "Uncollectible",
  void: "Void",
} as const;

export type KnownInvoiceStatus = keyof typeof INVOICE_STATUS_LABELS;

// Stripe's invoice status is an open enum: it may add a value this list lacks.
export const isKnownInvoiceStatus = (
  status: Stripe.Invoice.Status,
): status is KnownInvoiceStatus => Object.hasOwn(INVOICE_STATUS_LABELS, status);
