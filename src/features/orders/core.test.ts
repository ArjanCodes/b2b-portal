import type Stripe from "stripe";
import { describe, expect, it } from "vitest";
import { calculateTax, toOrderConfirmation } from "@/features/orders/core";

describe("calculateTax", () => {
  it("applies 21% exclusive VAT for NL", () => {
    expect(calculateTax("NL", 10_000)).toEqual({
      amountTotal: 12_100,
      tax: { amount: 2_100, pct: 21, type: "exclusive" },
    });
  });

  it("rounds the NL VAT amount to integer cents", () => {
    expect(calculateTax("NL", 999)).toEqual({
      amountTotal: 1_209,
      tax: { amount: 210, pct: 21, type: "exclusive" },
    });
  });

  it("charges no VAT on a zero amount", () => {
    expect(calculateTax("NL", 0)).toEqual({
      amountTotal: 0,
      tax: { amount: 0, pct: 21, type: "exclusive" },
    });
  });

  it.each([
    "DE",
    "FR",
    "BE",
  ])("reverse-charges other EU country %s at 0", (country) => {
    expect(calculateTax(country, 10_000)).toEqual({
      amountTotal: 10_000,
      tax: { amount: 0, pct: 0, type: "reverse-charge" },
    });
  });

  it.each(["US", "GB", "CH"])("zero-rates non-EU country %s", (country) => {
    expect(calculateTax(country, 10_000)).toEqual({
      amountTotal: 10_000,
      tax: { amount: 0, pct: 0, type: "zero-rated" },
    });
  });
});

describe("toOrderConfirmation", () => {
  const invoice = (overrides: Partial<Stripe.Invoice>) =>
    ({
      number: null,
      created: 1_700_000_000,
      currency: "eur",
      status: "draft",
      lines: { data: [] },
      total_discount_amounts: [],
      total_taxes: [],
      total: 0,
      ...overrides,
    }) as unknown as Stripe.Invoice;

  it("marks a draft as in review with the customer status name", () => {
    const order = toOrderConfirmation(invoice({ status: "draft" }));

    expect(order.inReview).toBe(true);
    expect(order.statusLabel).toBe("In review");
  });

  it("does not mark a finalized invoice as in review", () => {
    const order = toOrderConfirmation(invoice({ status: "open" }));

    expect(order.inReview).toBe(false);
    expect(order.statusLabel).toBe("Awaiting payment");
  });

  it("leaves out discounts of zero", () => {
    const order = toOrderConfirmation(
      invoice({
        total_discount_amounts: [
          { amount: 0, discount: "di_zero" },
          { amount: 12_500, discount: "di_real" },
        ],
      }),
    );

    expect(order.discounts).toEqual([{ amount: 12_500 }]);
  });
});
