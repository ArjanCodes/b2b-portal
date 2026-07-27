import {
  asArray,
  asBoolean,
  asNumber,
  asRecord,
  asString,
  asStringRecord,
} from "../encoding";
import { STRIPE_ROUTES } from "../routes";
import type { FakeReply, FakeRequest, RouteHandlers } from "../service";
import { withLiveCustomer } from "./customers";
import { type InvoiceRecord, seedInvoice } from "./invoices";
import {
  DEFAULT_CURRENCY,
  expandsTo,
  invalidRequest,
  list,
  nowInSeconds,
  ok,
  resourceMissing,
  withRecord,
} from "./shared";
import type { StripeStore } from "./store";

/**
 * Quotes. Record shape and seed helper are the contract the specs assert
 * against (see tests/api/quotes.spec.ts and tests/e2e/admin-quotes.spec.ts):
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

/** Adds a line, or answers with the 404 for a price that does not exist. */
function appendLine(
  store: StripeStore,
  quote: QuoteRecord,
  priceId: string,
  quantity: number,
): FakeReply | null {
  const price = store.prices.get(priceId);

  if (!price) {
    return resourceMissing(`No such price: '${priceId}'`);
  }

  quote.currency = price.currency;
  quote.lines.push({
    id: store.nextId("li"),
    price: price.id,
    quantity,
    unit_amount: price.unit_amount,
    amount: price.unit_amount * quantity,
    currency: price.currency,
  });

  return null;
}

function discountAmount(
  store: StripeStore,
  coupon: string | null,
  subtotal: number,
): number {
  if (!coupon) {
    return 0;
  }

  const record = store.coupons.get(coupon);
  if (!record) {
    return 0;
  }

  if (record.percent_off != null) {
    return Math.round((subtotal * record.percent_off) / 100);
  }

  return Math.min(record.amount_off ?? 0, subtotal);
}

/**
 * The generated invoice, embedded when the accept call expands it. The
 * invoices module keeps its serializer private, so this carries the fields the
 * accept path reads: identity, draft status, the carried-over totals.
 */
function serializeGeneratedInvoice(
  store: StripeStore,
  invoice: InvoiceRecord,
): Record<string, unknown> {
  const subtotal = invoice.lines.reduce((sum, line) => sum + line.amount, 0);
  const total = subtotal - discountAmount(store, invoice.coupon, subtotal);

  return {
    id: invoice.id,
    object: "invoice",
    created: invoice.created,
    customer: invoice.customer,
    currency: invoice.currency,
    status: invoice.status,
    number: invoice.number,
    metadata: invoice.metadata,
    collection_method: invoice.collection_method,
    due_date: invoice.due_date,
    auto_advance: invoice.auto_advance,
    subtotal,
    total,
    amount_due: total,
    livemode: false,
  };
}

function serializeQuote(
  store: StripeStore,
  quote: QuoteRecord,
  options: { expandInvoice: boolean },
): Record<string, unknown> {
  const subtotal = quote.lines.reduce((sum, line) => sum + line.amount, 0);
  const total = subtotal - discountAmount(store, quote.coupon, subtotal);

  const generated = quote.invoice
    ? store.invoices.get(quote.invoice)
    : undefined;
  const invoice =
    options.expandInvoice && generated
      ? serializeGeneratedInvoice(store, generated)
      : quote.invoice;

  return {
    id: quote.id,
    object: "quote",
    created: quote.created,
    customer: quote.customer,
    currency: quote.currency,
    status: quote.status,
    number: quote.number,
    description: quote.description,
    header: quote.header,
    metadata: quote.metadata,
    collection_method: quote.collection_method,
    automatic_tax: { enabled: quote.automatic_tax, status: null },
    invoice_settings: { days_until_due: quote.days_until_due },
    expires_at: quote.expires_at,
    invoice,
    amount_subtotal: subtotal,
    amount_total: total,
    discounts: quote.coupon ? [`di_${quote.id}`] : [],
    livemode: false,
    status_transitions: {
      finalized_at: quote.finalized_at,
      accepted_at: quote.accepted_at,
      canceled_at: quote.canceled_at,
    },
  };
}

function quoteReply(
  store: StripeStore,
  quote: QuoteRecord,
  request: FakeRequest,
): FakeReply {
  return ok(
    serializeQuote(store, quote, {
      expandInvoice: expandsTo(request, "invoice"),
    }),
  );
}

/** Runs `handle` against the quote, or answers with Stripe's 404. */
function withQuote(
  store: StripeStore,
  id: string,
  handle: (quote: QuoteRecord) => FakeReply,
): FakeReply {
  return withRecord(store.quotes, id, "quote", handle);
}

export function quoteRoutes(store: StripeStore): QuoteRoutes {
  return {
    [STRIPE_ROUTES.listQuotes]: (request) => {
      const customerId = asString(request.input.customer);
      const limit = asNumber(request.input.limit) ?? 10;

      const quotes = quotesFor(store, customerId)
        .sort((left, right) => right.created - left.created)
        .slice(0, limit);

      return ok(
        list(
          quotes.map((quote) =>
            serializeQuote(store, quote, { expandInvoice: false }),
          ),
          "/v1/quotes",
        ),
      );
    },

    [STRIPE_ROUTES.createQuote]: (request) => {
      const customerId = asString(request.input.customer);

      if (!customerId) {
        return invalidRequest("Missing required param: customer.");
      }

      return withLiveCustomer(store, customerId, (customer) => {
        const quote: QuoteRecord = {
          id: store.nextId("qt"),
          customer: customer.id,
          currency: DEFAULT_CURRENCY,
          status: "draft",
          number: null,
          description: asString(request.input.description) ?? null,
          header: asString(request.input.header) ?? null,
          metadata: asStringRecord(request.input.metadata),
          collection_method:
            asString(request.input.collection_method) ?? "charge_automatically",
          days_until_due:
            asNumber(asRecord(request.input.invoice_settings).days_until_due) ??
            null,
          automatic_tax:
            asBoolean(asRecord(request.input.automatic_tax).enabled) ?? false,
          expires_at:
            asNumber(request.input.expires_at) ?? nowInSeconds() + 30 * 86_400,
          coupon: null,
          invoice: null,
          lines: [],
          created: nowInSeconds(),
          finalized_at: null,
          accepted_at: null,
          canceled_at: null,
        };

        for (const entry of asArray(request.input.line_items)) {
          const item = asRecord(entry);
          const priceId = asString(item.price);

          if (!priceId) {
            return invalidRequest(
              "Missing required param: line_items[0][price].",
            );
          }

          const failure = appendLine(
            store,
            quote,
            priceId,
            asNumber(item.quantity) ?? 1,
          );

          if (failure) {
            return failure;
          }
        }

        const discount = asArray(request.input.discounts)
          .map((entry) => asString(asRecord(entry).coupon))
          .find((coupon): coupon is string => Boolean(coupon));

        if (discount) {
          if (!store.coupons.has(discount)) {
            return resourceMissing(`No such coupon: '${discount}'`);
          }
          quote.coupon = discount;
        }

        store.quotes.set(quote.id, quote);

        return quoteReply(store, quote, request);
      });
    },

    [STRIPE_ROUTES.getQuote]: (request) =>
      withQuote(store, request.params.id, (quote) =>
        quoteReply(store, quote, request),
      ),

    [STRIPE_ROUTES.finalizeQuote]: (request) =>
      withQuote(store, request.params.id, (quote) => {
        if (quote.status !== "draft") {
          return invalidRequest(
            `Quote ${quote.id} cannot be finalized from status ${quote.status}.`,
          );
        }

        quote.status = "open";
        quote.finalized_at = nowInSeconds();
        quote.number = `QT-FAKE-${quote.id.replace("qt_", "")}`;

        return quoteReply(store, quote, request);
      }),

    [STRIPE_ROUTES.acceptQuote]: (request) =>
      withQuote(store, request.params.id, (quote) => {
        if (quote.status !== "open") {
          return invalidRequest(
            `Quote ${quote.id} cannot be accepted from status ${quote.status}.`,
          );
        }

        quote.status = "accepted";
        quote.accepted_at = nowInSeconds();

        // Stripe generates the invoice as a draft with auto_advance off; the
        // app finalizes it separately, per the org's finalization policy.
        const invoiceId = seedInvoice(
          store,
          quote.customer,
          quote.lines.map((line) => ({
            priceId: line.price,
            quantity: line.quantity,
          })),
        );

        const invoice = store.invoices.get(invoiceId);
        if (invoice) {
          invoice.coupon = quote.coupon;
          invoice.metadata = { ...quote.metadata };
          invoice.collection_method = quote.collection_method;
          if (quote.days_until_due != null) {
            invoice.due_date = nowInSeconds() + quote.days_until_due * 86_400;
          }
        }

        quote.invoice = invoiceId;

        return quoteReply(store, quote, request);
      }),

    [STRIPE_ROUTES.cancelQuote]: (request) =>
      withQuote(store, request.params.id, (quote) => {
        if (quote.status !== "draft" && quote.status !== "open") {
          return invalidRequest(
            `Quote ${quote.id} cannot be canceled from status ${quote.status}.`,
          );
        }

        quote.status = "canceled";
        quote.canceled_at = nowInSeconds();

        return quoteReply(store, quote, request);
      }),
  };
}
