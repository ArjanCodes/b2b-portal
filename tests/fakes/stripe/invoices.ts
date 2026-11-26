import {
  asArray,
  asBoolean,
  asNumber,
  asRecord,
  asString,
  asStringArray,
  asStringRecord,
  type FormValue,
} from "../encoding";
import { STRIPE_ROUTES } from "../routes";
import type { FakeReply, RouteHandlers } from "../service";
import { adoptCurrency, currencyConflict, currencyMismatch } from "./currency";
import { withLiveCustomer } from "./customers";
import { couponDiscount } from "./discounts";
import type { PriceRecord } from "./products";
import {
  DEFAULT_CURRENCY,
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

/** Invoices and their line items. */

export interface InvoiceLineRecord {
  id: string;
  price: string;
  description: string;
  quantity: number;
  unit_amount: number;
  amount: number;
  currency: string;
}

export interface CustomFieldRecord {
  name: string;
  value: string;
}

function customFieldsFrom(input: FormValue | undefined): CustomFieldRecord[] {
  return asArray(input).flatMap((field) => {
    const record = asRecord(field);
    const name = asString(record.name);
    const value = asString(record.value);
    return name && value ? [{ name, value }] : [];
  });
}

export interface InvoiceRecord {
  id: string;
  customer: string;
  currency: string;
  /** The `currency` passed on create, which the first line must then match. */
  requested_currency: string | null;
  status: "draft" | "open" | "paid" | "void";
  number: string | null;
  description: string | null;
  metadata: Record<string, string>;
  collection_method: string;
  due_date: number | null;
  auto_advance: boolean;
  automatic_tax: boolean;
  payment_method_types: string[];
  custom_fields: CustomFieldRecord[];
  coupon: string | null;
  lines: InvoiceLineRecord[];
  created: number;
  finalized_at: number | null;
  sent_at: number | null;
}

type InvoiceRoutes = RouteHandlers<
  | typeof STRIPE_ROUTES.listInvoices
  | typeof STRIPE_ROUTES.createInvoice
  | typeof STRIPE_ROUTES.getInvoice
  | typeof STRIPE_ROUTES.updateInvoice
  | typeof STRIPE_ROUTES.addInvoiceLines
  | typeof STRIPE_ROUTES.finalizeInvoice
  | typeof STRIPE_ROUTES.sendInvoice
>;

export interface StripeInvoiceSeedOptions {
  /** Defaults to `draft`. Any other status is seeded as finalized. */
  status?: InvoiceRecord["status"];
}

function newInvoice(
  store: StripeStore,
  customerId: string,
  currency: string | null = null,
): InvoiceRecord {
  const invoice: InvoiceRecord = {
    id: store.nextId("in"),
    customer: customerId,
    currency: currency ?? DEFAULT_CURRENCY,
    requested_currency: currency,
    status: "draft",
    number: null,
    description: null,
    metadata: {},
    collection_method: "charge_automatically",
    due_date: null,
    auto_advance: false,
    automatic_tax: false,
    payment_method_types: [],
    custom_fields: [],
    coupon: null,
    lines: [],
    created: nowInSeconds(),
    finalized_at: null,
    sent_at: null,
  };
  store.invoices.set(invoice.id, invoice);

  return invoice;
}

function appendLine(
  store: StripeStore,
  invoice: InvoiceRecord,
  price: PriceRecord,
  quantity: number,
): void {
  const product = store.products.get(price.product);

  invoice.currency = price.currency;
  invoice.lines.push({
    id: store.nextId("il"),
    price: price.id,
    description: product ? product.name : price.id,
    quantity,
    unit_amount: price.unit_amount,
    amount: price.unit_amount * quantity,
    currency: price.currency,
  });
}

/** The currency every line on the invoice must share, once one is fixed. */
function fixedCurrency(invoice: InvoiceRecord): string | null {
  return invoice.lines[0]?.currency ?? invoice.requested_currency;
}

/**
 * The draft to open transition, which assigns the number. Reached explicitly
 * through the finalize route and implicitly by sending a draft invoice.
 */
function finalizeDraft(invoice: InvoiceRecord): void {
  invoice.status = "open";
  invoice.finalized_at = nowInSeconds();
  invoice.number = `FAKE-${invoice.id.replace("in_", "")}`;
}

function serializeLine(
  store: StripeStore,
  invoice: InvoiceRecord,
  line: InvoiceLineRecord,
  taxes: TaxLine[],
): Record<string, unknown> {
  const price = store.prices.get(line.price);

  return {
    id: line.id,
    object: "line_item",
    amount: line.amount,
    currency: line.currency,
    description: line.description,
    quantity: line.quantity,
    invoice: invoice.id,
    livemode: false,
    metadata: {},
    discountable: true,
    taxes,
    pricing: price
      ? {
          type: "price_details",
          price_details: { price: price.id, product: price.product },
          unit_amount_decimal: String(line.unit_amount),
        }
      : null,
  };
}

/**
 * The invoice as Stripe answers with it. Exported because a quote embeds its
 * generated invoice when the caller expands it, and that embedded invoice must
 * be shape-identical to the one a later `GET /v1/invoices/:id` returns.
 */
export function serializeInvoice(
  store: StripeStore,
  invoice: InvoiceRecord,
): Record<string, unknown> {
  const amounts = invoice.lines.map((line) => line.amount);
  const subtotal = amounts.reduce((sum, amount) => sum + amount, 0);
  const discount = couponDiscount(store, invoice.coupon, subtotal);
  const taxOn = (lineAmounts: number[]) =>
    computeTax(
      store,
      store.customers.get(invoice.customer),
      invoice.currency,
      lineAmounts,
      invoice.automatic_tax,
    );
  const tax = taxOn(allocateDiscount(amounts, discount));
  const taxBeforeDiscount = discount > 0 ? taxOn(amounts) : tax;
  const total = subtotal - discount + tax.exclusiveTax;
  const totalExcludingTax = subtotal - discount - tax.inclusiveTax;

  return {
    id: invoice.id,
    object: "invoice",
    created: invoice.created,
    customer: invoice.customer,
    currency: invoice.currency,
    status: invoice.status,
    number: invoice.number,
    description: invoice.description,
    metadata: invoice.metadata,
    collection_method: invoice.collection_method,
    due_date: invoice.due_date,
    auto_advance: invoice.auto_advance,
    automatic_tax: {
      ...serializeAutomaticTax(invoice.automatic_tax, tax.status),
      disabled_reason: null,
    },
    payment_settings: {
      payment_method_types: invoice.payment_method_types,
    },
    custom_fields: invoice.custom_fields.length ? invoice.custom_fields : null,
    discounts: invoice.coupon ? [`di_${invoice.id}`] : [],
    total_discount_amounts: invoice.coupon
      ? [{ amount: discount, discount: `di_${invoice.id}` }]
      : [],
    subtotal,
    subtotal_excluding_tax: subtotal - taxBeforeDiscount.inclusiveTax,
    total_taxes: tax.totalTaxes,
    total,
    total_excluding_tax: totalExcludingTax,
    amount_due: total,
    amount_paid: 0,
    amount_remaining: total,
    attempted: false,
    livemode: false,
    hosted_invoice_url:
      invoice.status === "draft"
        ? null
        : `https://fake.stripe.local/invoices/${invoice.id}`,
    invoice_pdf:
      invoice.status === "draft"
        ? null
        : `https://fake.stripe.local/invoices/${invoice.id}.pdf`,
    status_transitions: {
      finalized_at: invoice.finalized_at,
      marked_uncollectible_at: null,
      paid_at: null,
      voided_at: null,
    },
    lines: list(
      invoice.lines.map((line, index) =>
        serializeLine(store, invoice, line, tax.lineTaxes[index]),
      ),
      `/v1/invoices/${invoice.id}/lines`,
    ),
  };
}

export function seedInvoice(
  store: StripeStore,
  customerId: string,
  lines: { priceId: string; quantity: number }[] = [],
  options: StripeInvoiceSeedOptions = {},
): string {
  const invoice = newInvoice(store, customerId);

  for (const line of lines) {
    const price = store.prices.get(line.priceId);
    if (price) {
      appendLine(store, invoice, price, line.quantity);
    }
  }

  if (invoice.lines.length > 0) {
    adoptCurrency(store, customerId, invoice.currency);
  }

  if (options.status && options.status !== "draft") {
    finalizeDraft(invoice);
    invoice.status = options.status;
  }

  return invoice.id;
}

export function invoicesFor(
  store: StripeStore,
  customerId?: string,
): InvoiceRecord[] {
  const invoices = [...store.invoices.values()];

  return customerId
    ? invoices.filter((invoice) => invoice.customer === customerId)
    : invoices;
}

/** Runs `handle` against the invoice, or answers with Stripe's 404. */
function withInvoice(
  store: StripeStore,
  id: string,
  handle: (invoice: InvoiceRecord) => FakeReply,
): FakeReply {
  return withRecord(store.invoices, id, "invoice", handle);
}

export function invoiceRoutes(store: StripeStore): InvoiceRoutes {
  return {
    [STRIPE_ROUTES.listInvoices]: (request) => {
      const customerId = asString(request.input.customer);
      const status = asString(request.input.status);
      const limit = asNumber(request.input.limit) ?? 10;

      const { page, hasMore } = paginate(
        invoicesFor(store, customerId)
          .filter((invoice) => !status || invoice.status === status)
          .sort((left, right) => right.created - left.created),
        limit,
        asString(request.input.starting_after),
      );

      return ok(
        list(
          page.map((invoice) => serializeInvoice(store, invoice)),
          "/v1/invoices",
          hasMore,
        ),
      );
    },

    [STRIPE_ROUTES.createInvoice]: (request) => {
      const customerId = asString(request.input.customer);

      if (!customerId) {
        return invalidRequest("Missing required param: customer.");
      }

      return withLiveCustomer(store, customerId, (customer) => {
        const invoice = newInvoice(
          store,
          customer.id,
          asString(request.input.currency) ?? null,
        );

        invoice.description = asString(request.input.description) ?? null;
        invoice.due_date = asNumber(request.input.due_date) ?? null;
        invoice.collection_method =
          asString(request.input.collection_method) ?? "charge_automatically";
        invoice.auto_advance = asBoolean(request.input.auto_advance) ?? false;
        invoice.automatic_tax =
          asBoolean(asRecord(request.input.automatic_tax).enabled) ?? false;
        invoice.payment_method_types = asStringArray(
          asRecord(request.input.payment_settings).payment_method_types,
        );
        invoice.metadata = asStringRecord(request.input.metadata);
        invoice.custom_fields = customFieldsFrom(request.input.custom_fields);

        const discount = asArray(request.input.discounts)
          .map((entry) => asString(asRecord(entry).coupon))
          .find((coupon): coupon is string => Boolean(coupon));

        if (discount) {
          if (!store.coupons.has(discount)) {
            return resourceMissing(`No such coupon: '${discount}'`);
          }
          invoice.coupon = discount;
        }

        return ok(serializeInvoice(store, invoice));
      });
    },

    [STRIPE_ROUTES.getInvoice]: (request) =>
      withInvoice(store, request.params.id, (invoice) =>
        ok(serializeInvoice(store, invoice)),
      ),

    [STRIPE_ROUTES.updateInvoice]: (request) =>
      withInvoice(store, request.params.id, (invoice) => {
        if (request.input.metadata !== undefined) {
          invoice.metadata = {
            ...invoice.metadata,
            ...asStringRecord(request.input.metadata),
          };
        }

        const description = asString(request.input.description);
        if (description !== undefined) {
          invoice.description = description;
        }

        if (request.input.custom_fields !== undefined) {
          invoice.custom_fields = customFieldsFrom(request.input.custom_fields);
        }

        if (request.input.payment_settings !== undefined) {
          invoice.payment_method_types = asStringArray(
            asRecord(request.input.payment_settings).payment_method_types,
          );
        }

        const dueDate = asNumber(request.input.due_date);
        if (dueDate !== undefined) {
          invoice.due_date = dueDate;
        }

        const autoAdvance = asBoolean(request.input.auto_advance);
        if (autoAdvance !== undefined) {
          invoice.auto_advance = autoAdvance;
        }

        return ok(serializeInvoice(store, invoice));
      }),

    [STRIPE_ROUTES.addInvoiceLines]: (request) =>
      withInvoice(store, request.params.id, (invoice) => {
        if (invoice.status !== "draft") {
          return invalidRequest(
            `Invoice ${invoice.id} is no longer a draft and cannot be modified.`,
          );
        }

        const lines: { price: PriceRecord; quantity: number }[] = [];

        for (const entry of asArray(request.input.lines)) {
          const line = asRecord(entry);
          const priceId = asString(asRecord(line.pricing).price);

          if (!priceId) {
            return invalidRequest(
              "Missing required param: lines[0][pricing][price].",
            );
          }

          const price = store.prices.get(priceId);

          if (!price) {
            return resourceMissing(`No such price: '${priceId}'`);
          }

          lines.push({ price, quantity: asNumber(line.quantity) ?? 1 });
        }

        if (lines.length === 0) {
          return ok(serializeInvoice(store, invoice));
        }

        const currency = fixedCurrency(invoice) ?? lines[0].price.currency;

        if (lines.some((line) => line.price.currency !== currency)) {
          return currencyMismatch();
        }

        const customer = store.customers.get(invoice.customer);
        const conflict =
          customer && currencyConflict(store, customer, currency);

        if (conflict) {
          return conflict;
        }

        for (const line of lines) {
          appendLine(store, invoice, line.price, line.quantity);
        }
        adoptCurrency(store, invoice.customer, currency);

        return ok(serializeInvoice(store, invoice));
      }),

    [STRIPE_ROUTES.finalizeInvoice]: (request) =>
      withInvoice(store, request.params.id, (invoice) => {
        if (invoice.status !== "draft") {
          return invalidRequest(`Invoice ${invoice.id} is already finalized.`);
        }

        finalizeDraft(invoice);

        const autoAdvance = asBoolean(request.input.auto_advance);
        if (autoAdvance !== undefined) {
          invoice.auto_advance = autoAdvance;
        }

        return ok(serializeInvoice(store, invoice));
      }),

    [STRIPE_ROUTES.sendInvoice]: (request) =>
      withInvoice(store, request.params.id, (invoice) => {
        // Stripe finalizes a draft invoice as part of sending it.
        if (invoice.status === "draft") {
          finalizeDraft(invoice);
        }

        invoice.sent_at = nowInSeconds();

        return ok(serializeInvoice(store, invoice));
      }),
  };
}
