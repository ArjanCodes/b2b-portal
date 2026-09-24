import type Stripe from "stripe";
import type { StatusOption } from "@/components/admin/list";

export const QUOTE_STATUS_OPTIONS = [
  { value: "open", label: "Open" },
  { value: "accepted", label: "Accepted" },
  { value: "canceled", label: "Canceled" },
  { value: "draft", label: "Draft" },
  { value: "all", label: "All" },
] as const satisfies readonly StatusOption<
  Stripe.QuoteListParams.Status | "all"
>[];

export type QuoteStatusFilter = (typeof QUOTE_STATUS_OPTIONS)[number]["value"];
