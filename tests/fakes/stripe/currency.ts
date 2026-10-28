import type { FakeReply } from "../service";
import type { CustomerRecord } from "./customers";
import { invalidRequest } from "./shared";
import type { StripeStore } from "./store";

/**
 * Stripe pins a customer to one currency while anything billable is in flight
 * for it, and frees it again once nothing is. A draft or open quote, a pending
 * invoice item and a finalized unpaid invoice count as in flight.
 */

export const CURRENCY_MISMATCH =
  "The currency of the prices specified on the line items must match the currency of the customer.";

export function currencyMismatch(): FakeReply {
  return invalidRequest(CURRENCY_MISMATCH);
}

export function isCurrencyLocked(
  store: StripeStore,
  customerId: string,
): boolean {
  const ofCustomer = <Value extends { customer: string }>(
    map: Map<string, Value>,
  ) => [...map.values()].filter((record) => record.customer === customerId);

  return (
    ofCustomer(store.quotes).some(
      (quote) => quote.status === "draft" || quote.status === "open",
    ) ||
    ofCustomer(store.invoiceItems).some((item) => item.invoice === null) ||
    ofCustomer(store.invoices).some((invoice) => invoice.status === "open")
  );
}

/**
 * The rejection for billing `customer` in `currency`, or null when that is
 * allowed. A caller that goes ahead then hands the currency to the customer
 * with `adoptCurrency`.
 */
export function currencyConflict(
  store: StripeStore,
  customer: CustomerRecord,
  currency: string,
): FakeReply | null {
  const conflicts =
    customer.currency !== null &&
    customer.currency !== currency &&
    isCurrencyLocked(store, customer.id);

  return conflicts ? currencyMismatch() : null;
}

export function adoptCurrency(
  store: StripeStore,
  customerId: string,
  currency: string,
): void {
  const customer = store.customers.get(customerId);

  if (customer) {
    customer.currency = currency;
  }
}
