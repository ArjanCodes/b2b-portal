import { asBoolean, asNumber, asRecord, asString } from "../encoding";
import { STRIPE_ROUTES } from "../routes";
import type { RouteHandlers } from "../service";
import { adoptCurrency, currencyConflict } from "./currency";
import { withLiveCustomer } from "./customers";
import {
  invalidRequest,
  list,
  nowInSeconds,
  ok,
  paginate,
  resourceMissing,
  withRecord,
} from "./shared";
import type { StripeStore } from "./store";

/**
 * Invoice items. Only pending ones exist here: nothing pulls an item onto an
 * invoice yet, so `invoice` stays null until a slice needs that.
 */

export interface InvoiceItemRecord {
  id: string;
  customer: string;
  price: string;
  quantity: number;
  currency: string;
  invoice: string | null;
  created: number;
}

type InvoiceItemRoutes = RouteHandlers<
  | typeof STRIPE_ROUTES.listInvoiceItems
  | typeof STRIPE_ROUTES.createInvoiceItem
  | typeof STRIPE_ROUTES.deleteInvoiceItem
>;

function serializeInvoiceItem(
  store: StripeStore,
  item: InvoiceItemRecord,
): Record<string, unknown> {
  const price = store.prices.get(item.price);
  const unitAmount = price?.unit_amount ?? 0;

  return {
    id: item.id,
    object: "invoiceitem",
    customer: item.customer,
    currency: item.currency,
    quantity: item.quantity,
    amount: unitAmount * item.quantity,
    invoice: item.invoice,
    date: item.created,
    livemode: false,
    metadata: {},
    pricing: price
      ? {
          type: "price_details",
          price_details: { price: price.id, product: price.product },
          unit_amount_decimal: String(unitAmount),
        }
      : null,
  };
}

export function seedInvoiceItem(
  store: StripeStore,
  customerId: string,
  priceId: string,
  quantity = 1,
): string {
  const price = store.prices.get(priceId);

  if (!price) {
    throw new Error(`No such price: ${priceId}`);
  }

  const item: InvoiceItemRecord = {
    id: store.nextId("ii"),
    customer: customerId,
    price: price.id,
    quantity,
    currency: price.currency,
    invoice: null,
    created: nowInSeconds(),
  };
  store.invoiceItems.set(item.id, item);
  adoptCurrency(store, customerId, price.currency);

  return item.id;
}

export function invoiceItemRoutes(store: StripeStore): InvoiceItemRoutes {
  return {
    [STRIPE_ROUTES.listInvoiceItems]: (request) => {
      const customerId = asString(request.input.customer);
      const pending = asBoolean(request.input.pending);
      const limit = asNumber(request.input.limit) ?? 10;

      const { page, hasMore } = paginate(
        [...store.invoiceItems.values()]
          .filter((item) => !customerId || item.customer === customerId)
          .filter(
            (item) =>
              pending === undefined || (item.invoice === null) === pending,
          )
          .sort((left, right) => right.created - left.created),
        limit,
        asString(request.input.starting_after),
      );

      return ok(
        list(
          page.map((item) => serializeInvoiceItem(store, item)),
          "/v1/invoiceitems",
          hasMore,
        ),
      );
    },

    [STRIPE_ROUTES.createInvoiceItem]: (request) => {
      const customerId = asString(request.input.customer);

      if (!customerId) {
        return invalidRequest("Missing required param: customer.");
      }

      return withLiveCustomer(store, customerId, (customer) => {
        const priceId =
          asString(request.input.price) ??
          asString(asRecord(request.input.pricing).price);

        if (!priceId) {
          return invalidRequest("Missing required param: pricing[price].");
        }

        const price = store.prices.get(priceId);

        if (!price) {
          return resourceMissing(`No such price: '${priceId}'`);
        }

        const conflict = currencyConflict(store, customer, price.currency);

        if (conflict) {
          return conflict;
        }

        const item: InvoiceItemRecord = {
          id: store.nextId("ii"),
          customer: customer.id,
          price: price.id,
          quantity: asNumber(request.input.quantity) ?? 1,
          currency: price.currency,
          invoice: null,
          created: nowInSeconds(),
        };
        store.invoiceItems.set(item.id, item);
        adoptCurrency(store, customer.id, price.currency);

        return ok(serializeInvoiceItem(store, item));
      });
    },

    [STRIPE_ROUTES.deleteInvoiceItem]: (request) =>
      withRecord(
        store.invoiceItems,
        request.params.id,
        "invoiceitem",
        (item) => {
          store.invoiceItems.delete(item.id);

          return ok({ id: item.id, object: "invoiceitem", deleted: true });
        },
      ),
  };
}
