import Stripe from "stripe";
import { DomainError } from "@/lib/errors";

export const CURRENCY_LOCKED_MESSAGE =
  "Stripe locks this customer's currency while a quote or invoice is open. Cancel the open quote, delete pending invoice items, or settle the unpaid invoice, then try again.";

const CURRENCY_MISMATCH = /must match the currency of the customer/i;

export function toDomainError(error: Error): Error {
  if (!(error instanceof Stripe.errors.StripeError)) return error;

  if (CURRENCY_MISMATCH.test(error.message)) {
    return new DomainError(CURRENCY_LOCKED_MESSAGE);
  }

  return new DomainError(error.message);
}
