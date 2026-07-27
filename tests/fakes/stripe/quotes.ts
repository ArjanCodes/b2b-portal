import { STRIPE_ROUTES } from "../routes";
import type { RouteHandlers } from "../service";
import { invalidRequest, nowInSeconds, resourceMissing } from "./shared";
import type { StripeStore } from "./store";

/**
 * Quotes. Record shape and seed helper are the contract the specs assert
 * against; the route handlers are stubs pending implementation. Intended
 * behavior (see tests/api/quotes.spec.ts and tests/e2e/admin-quotes.spec.ts):
 * create -> `draft`; finalize -> `open` + assigns `number`; accept ->
 * `accepted` + creates a draft invoice in the store (carrying the quote's
 * lines, coupon and metadata) and sets `quote.invoice`, honoring
 * `expand[]=invoice`; cancel -> `canceled`; list filters by `customer`.
 */

export interface QuoteLineRecord {
  id: string;
  price: string;
  quantity: number;
  unit_amount: number;
  amount: number;
  currency: string;
}

export interface QuoteRecord {
  id: string;
  customer: string;
  currency: string;
  status: "draft" | "open" | "accepted" | "canceled";
  number: string | null;
  description: string | null;
  header: string | null;
  metadata: Record<string, string>;
  collection_method: string;
  days_until_due: number | null;
  automatic_tax: boolean;
  expires_at: number;
  coupon: string | null;
  /** Id of the invoice generated on acceptance, once accepted. */
  invoice: string | null;
  lines: QuoteLineRecord[];
  created: number;
  finalized_at: number | null;
  accepted_at: number | null;
  canceled_at: number | null;
}

type QuoteRoutes = RouteHandlers<
  | typeof STRIPE_ROUTES.listQuotes
  | typeof STRIPE_ROUTES.createQuote
  | typeof STRIPE_ROUTES.getQuote
  | typeof STRIPE_ROUTES.finalizeQuote
  | typeof STRIPE_ROUTES.acceptQuote
  | typeof STRIPE_ROUTES.cancelQuote
>;

export interface StripeQuoteSeed {
  customerId: string;
  lines?: { priceId: string; quantity: number }[];
  status?: QuoteRecord["status"];
  coupon?: string | null;
  metadata?: Record<string, string>;
  daysUntilDue?: number | null;
  /** Defaults to 30 days from now. */
  expiresAt?: number;
}

export function seedQuote(store: StripeStore, seed: StripeQuoteSeed): string {
  const status = seed.status ?? "draft";

  const quote: QuoteRecord = {
    id: store.nextId("qt"),
    customer: seed.customerId,
    currency: "eur",
    status,
    number: null,
    description: null,
    header: null,
    metadata: seed.metadata ?? {},
    collection_method: "send_invoice",
    days_until_due: seed.daysUntilDue ?? null,
    automatic_tax: false,
    expires_at: seed.expiresAt ?? nowInSeconds() + 30 * 86_400,
    coupon: seed.coupon ?? null,
    invoice: null,
    lines: [],
    created: nowInSeconds(),
    finalized_at: null,
    accepted_at: null,
    canceled_at: null,
  };

  for (const line of seed.lines ?? []) {
    const price = store.prices.get(line.priceId);
    if (!price) {
      continue;
    }
    quote.currency = price.currency;
    quote.lines.push({
      id: store.nextId("li"),
      price: price.id,
      quantity: line.quantity,
      unit_amount: price.unit_amount,
      amount: price.unit_amount * line.quantity,
      currency: price.currency,
    });
  }

  if (status !== "draft") {
    quote.finalized_at = quote.created;
    quote.number = `QT-FAKE-${quote.id.replace("qt_", "")}`;
  }

  store.quotes.set(quote.id, quote);

  return quote.id;
}

export function quotesFor(
  store: StripeStore,
  customerId?: string,
): QuoteRecord[] {
  const quotes = [...store.quotes.values()];

  return customerId
    ? quotes.filter((quote) => quote.customer === customerId)
    : quotes;
}

export function quoteRoutes(store: StripeStore): QuoteRoutes {
  const notImplemented = () =>
    invalidRequest("The quote fake is not implemented yet.");

  return {
    [STRIPE_ROUTES.listQuotes]: notImplemented,
    [STRIPE_ROUTES.createQuote]: notImplemented,
    [STRIPE_ROUTES.getQuote]: (request) =>
      store.quotes.has(request.params.id)
        ? notImplemented()
        : resourceMissing(`No such quote: '${request.params.id}'`),
    [STRIPE_ROUTES.finalizeQuote]: notImplemented,
    [STRIPE_ROUTES.acceptQuote]: notImplemented,
    [STRIPE_ROUTES.cancelQuote]: notImplemented,
  };
}
