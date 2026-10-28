import Stripe from "stripe";
import { describe, expect, test } from "vitest";
import { DomainError } from "@/lib/errors";
import {
  CURRENCY_LOCKED_MESSAGE,
  toDomainError,
} from "@/lib/integrations/stripe-errors";

const stripeError = (message: string) =>
  new Stripe.errors.StripeInvalidRequestError({
    message,
    type: "invalid_request_error",
    code: "parameter_invalid",
    requestId: "req_123",
  });

describe("toDomainError", () => {
  test("passes Stripe's message through as a domain error", () => {
    const result = toDomainError(stripeError("No such price: 'price_1'"));

    expect(result).toBeInstanceOf(DomainError);
    expect(result.message).toBe("No such price: 'price_1'");
  });

  test("keeps nothing from the Stripe error but its message", () => {
    const result = toDomainError(stripeError("No such price: 'price_1'"));

    expect(Object.keys(result)).toEqual([]);
  });

  test("translates the currency mismatch into the open-item explanation", () => {
    const result = toDomainError(
      stripeError(
        "The Currency of the prices specified on the line items Must Match the currency of the customer (usd).",
      ),
    );

    expect(result).toBeInstanceOf(DomainError);
    expect(result.message).toBe(CURRENCY_LOCKED_MESSAGE);
  });

  test("leaves non-Stripe errors untouched", () => {
    const error = new Error("database down");

    expect(toDomainError(error)).toBe(error);
  });
});
