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
import { adoptCurrency, currencyConflict, currencyMismatch } from "./currency";
import { withLiveCustomer } from "./customers";
import { couponDiscount } from "./discounts";
import { seedInvoice, serializeInvoice } from "./invoices";
import { type PriceRecord, serializePrice } from "./products";
import {
  DEFAULT_CURRENCY,
  expandsTo,
  invalidRequest,
  list,
  nowInSeconds,
  ok,
  paginate,
  resourceMissing,
  withRecord,
} from "./shared";
import type { StripeStore } from "./store";
import {
  allocateDiscount,
  computeTax,
  serializeAutomaticTax,
  type TaxLine,
} from "./tax";

/**
 * Quotes. Record shape and seed helper are the contract the specs assert
 * against (see tests/api/quotes.spec.ts and tests/e2e/admin-quotes.spec.ts):
 * create -> `draft`; finalize -> `open` + assigns `number`; accept ->
 * `accepted` + creates a draft invoice in the store (carrying the quote's
 * lines, coupon and metadata) and sets `quote.invoice`, honoring
 * `expand[]=invoice`; cancel -> `canceled`; list filters by `customer` and
 * `status`; `line_items` are served when expanded; the PDF is served for any
 * quote that was ever finalized.
 *
 * The expanded invoice is serialized by the invoices module, so the invoice
 * embedded in an accepted quote is shape-identical to the same invoice fetched
 * through `GET /v1/invoices/:id`.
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
  | typeof STRIPE_ROUTES.getQuotePdf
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
    currency: DEFAULT_CURRENCY,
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
    // A typo'd price id would otherwise seed a quote with no lines and fail
    // far from its cause, so the seed refuses rather than skips.
    if (!price) {
      throw new Error(
        `seedQuote: no such price '${line.priceId}'. Seed the product first.`,
      );
    }
    appendLine(store, quote, price, line.quantity);
  }

  if (status !== "draft") {
    quote.finalized_at = quote.created;
    quote.number = `QT-FAKE-${quote.id.replace("qt_", "")}`;
  }

  if (quote.lines.length > 0) {
    adoptCurrency(store, quote.customer, quote.currency);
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

/**
 * The one place a line is built from a price, keeping the quote's currency in
 * step with it. Callers look the price up: the route path answers with Stripe's
 * 404 when it is missing, the seed path throws.
 */
function appendLine(
  store: StripeStore,
  quote: QuoteRecord,
  price: PriceRecord,
  quantity: number,
): void {
  quote.currency = price.currency;
  quote.lines.push({
    id: store.nextId("li"),
    price: price.id,
    quantity,
    unit_amount: price.unit_amount,
    amount: price.unit_amount * quantity,
    currency: price.currency,
  });
}

function serializeLineItem(
  store: StripeStore,
  line: QuoteLineRecord,
  discounted: number,
  taxes: TaxLine[],
): Record<string, unknown> {
  const price = store.prices.get(line.price);
  const product = price ? store.products.get(price.product) : undefined;
  const amountTax = taxes.reduce((sum, tax) => sum + tax.amount, 0);
  const exclusiveTax = taxes
    .filter((tax) => tax.tax_behavior === "exclusive")
    .reduce((sum, tax) => sum + tax.amount, 0);

  return {
    id: line.id,
    object: "item",
    amount_subtotal: line.amount,
    amount_discount: line.amount - discounted,
    amount_tax: amountTax,
    amount_total: discounted + exclusiveTax,
    currency: line.currency,
    description: product ? product.name : line.price,
    quantity: line.quantity,
    price: price ? serializePrice(price) : line.price,
  };
}

interface QuoteExpansions {
  expandInvoice: boolean;
  expandLineItems: boolean;
}

function serializeQuote(
  store: StripeStore,
  quote: QuoteRecord,
  options: QuoteExpansions,
): Record<string, unknown> {
  const subtotal = quote.lines.reduce((sum, line) => sum + line.amount, 0);
  const discount = couponDiscount(store, quote.coupon, subtotal);
  const discounted = allocateDiscount(
    quote.lines.map((line) => line.amount),
    discount,
  );
  const tax = computeTax(
    store,
    store.customers.get(quote.customer),
    quote.currency,
    discounted,
    quote.automatic_tax,
  );
  const amountTax = tax.totalTaxes.reduce(
    (sum, entry) => sum + entry.amount,
    0,
  );

  const generated = quote.invoice
    ? store.invoices.get(quote.invoice)
    : undefined;
  const invoice =
    options.expandInvoice && generated
      ? serializeInvoice(store, generated)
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
    automatic_tax: serializeAutomaticTax(quote.automatic_tax, tax.status),
    invoice_settings: { days_until_due: quote.days_until_due },
    expires_at: quote.expires_at,
    invoice,
    amount_subtotal: subtotal,
    amount_total: subtotal - discount + tax.exclusiveTax,
    total_details: {
      amount_discount: discount,
      amount_shipping: 0,
      amount_tax: amountTax,
    },
    discounts: quote.coupon ? [`di_${quote.id}`] : [],
    livemode: false,
    status_transitions: {
      finalized_at: quote.finalized_at,
      accepted_at: quote.accepted_at,
      canceled_at: quote.canceled_at,
    },
    ...(options.expandLineItems && {
      line_items: list(
        quote.lines.map((line, index) =>
          serializeLineItem(
            store,
            line,
            discounted[index],
            tax.lineTaxes[index],
          ),
        ),
        `/v1/quotes/${quote.id}/line_items`,
      ),
    }),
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
      expandLineItems: expandsTo(request, "line_items"),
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

const quotePdfBytes = (quote: QuoteRecord) =>
  new TextEncoder().encode(
    `%PDF-1.4\n% fake quote ${quote.number ?? quote.id}\n%%EOF\n`,
  );

export function quoteRoutes(store: StripeStore): QuoteRoutes {
  return {
    [STRIPE_ROUTES.listQuotes]: (request) => {
      const customerId = asString(request.input.customer);
      const status = asString(request.input.status);
      const limit = asNumber(request.input.limit) ?? 10;
      const expandLineItems = expandsTo(request, "line_items");

      const { page, hasMore } = paginate(
        quotesFor(store, customerId)
          .filter((quote) => !status || quote.status === status)
          .sort((left, right) => right.created - left.created),
        limit,
        asString(request.input.starting_after),
      );

      return ok(
        list(
          page.map((quote) =>
            serializeQuote(store, quote, {
              expandInvoice: false,
              expandLineItems,
            }),
          ),
          "/v1/quotes",
          hasMore,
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

          const price = store.prices.get(priceId);

          if (!price) {
            return resourceMissing(`No such price: '${priceId}'`);
          }

          if (quote.lines.length > 0 && price.currency !== quote.currency) {
            return currencyMismatch();
          }

          appendLine(store, quote, price, asNumber(item.quantity) ?? 1);
        }

        if (quote.lines.length > 0) {
          const conflict = currencyConflict(store, customer, quote.currency);

          if (conflict) {
            return conflict;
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

        if (quote.lines.length > 0) {
          adoptCurrency(store, customer.id, quote.currency);
        }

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
          invoice.automatic_tax = quote.automatic_tax;
          invoice.metadata = { ...quote.metadata };
          invoice.collection_method = quote.collection_method;
          if (quote.days_until_due != null) {
            invoice.due_date = nowInSeconds() + quote.days_until_due * 86_400;
          }
        }

        quote.invoice = invoiceId;

        return quoteReply(store, quote, request);
      }),

    [STRIPE_ROUTES.getQuotePdf]: (request) =>
      withQuote(store, request.params.id, (quote) =>
        quote.finalized_at === null
          ? invalidRequest(
              `Quote ${quote.id} is a draft and has no PDF until it is finalized.`,
            )
          : {
              status: 200,
              bytes: quotePdfBytes(quote),
              headers: { "content-type": "application/pdf" },
            },
      ),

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
