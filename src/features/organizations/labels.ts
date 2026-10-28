import type {
  Currency,
  InvoiceFinalizationPolicy,
  SeatAccessPolicy,
} from "@prisma/client";

export const SEAT_ACCESS_LABELS = {
  INVOICE_FINALIZED: "Invoice created",
  PAYMENT_RECEIVED: "Payment received",
} as const satisfies Record<SeatAccessPolicy, string>;

export const CURRENCY_LABELS = {
  eur: "EUR",
  usd: "USD",
} as const satisfies Record<Currency, string>;

export const CURRENCY_SYMBOLS = { eur: "€", usd: "$" } satisfies Record<
  Currency,
  string
>;

export const CURRENCY_ORDER = ["eur", "usd"] satisfies Currency[];

export const INVOICE_FINALIZATION_LABELS = {
  AUTOMATIC: "Automatic",
  MANUAL: "Manual",
} as const satisfies Record<InvoiceFinalizationPolicy, string>;
