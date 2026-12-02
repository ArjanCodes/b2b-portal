import type Stripe from "stripe";
import { describe, expect, it } from "vitest";
import { calculateTax, toOrderConfirmation } from "@/features/orders/core";

describe("calculateTax", () => {
  const nl = { country: "NL", vatIds: [] };

  it("applies 21% exclusive VAT for NL", () => {
    expect(calculateTax(nl, 10_000)).toEqual({
      amountTotal: 12_100,
      tax: { amount: 2_100, pct: 21, type: "exclusive" },
    });
  });

  it("rounds the NL VAT amount to integer cents", () => {
    expect(calculateTax(nl, 999)).toEqual({
      amountTotal: 1_209,
      tax: { amount: 210, pct: 21, type: "exclusive" },
    });
  });

  it("charges no VAT on a zero amount", () => {
    expect(calculateTax(nl, 0)).toEqual({
      amountTotal: 0,
      tax: { amount: 0, pct: 21, type: "exclusive" },
    });
  });

  it.each([
    ["DE", 19, 1_900],
    ["FR", 20, 2_000],
    ["FI", 25.5, 2_550],
  ] as const)(
    "charges an EU consumer in %s that country's VAT of %s%%",
    (country, pct, amount) => {
      expect(calculateTax({ country, vatIds: [] }, 10_000)).toEqual({
        amountTotal: 10_000 + amount,
        tax: { amount, pct, type: "exclusive" },
      });
    },
  );

  it.each([
    ["DE", "DE123456789"],
    ["FR", "FR12345678901"],
    ["GR", "EL123456789"],
    ["BE", "BE0123.456.789"],
  ])("reverse-charges %s with VAT ID %s at 0", (country, vatId) => {
    expect(calculateTax({ country, vatIds: [vatId] }, 10_000)).toEqual({
      amountTotal: 10_000,
      tax: { amount: 0, pct: 0, type: "reverse-charge" },
    });
  });

  it("charges NL VAT to a Dutch business with a Dutch VAT ID", () => {
    expect(
      calculateTax({ country: "NL", vatIds: ["NL123456789B01"] }, 10_000),
    ).toEqual({
      amountTotal: 12_100,
      tax: { amount: 2_100, pct: 21, type: "exclusive" },
    });
  });

  it("charges an EU customer VAT when the VAT ID is Dutch or not a VAT ID", () => {
    expect(
      calculateTax({ country: "DE", vatIds: ["NL123456789B01"] }, 10_000).tax,
    ).toEqual({ amount: 1_900, pct: 19, type: "exclusive" });
    expect(
      calculateTax({ country: "DE", vatIds: ["US12"] }, 10_000).tax,
    ).toEqual({ amount: 1_900, pct: 19, type: "exclusive" });
  });

  it.each(["US", "GB", "CH"])("zero-rates non-EU country %s", (country) => {
    expect(calculateTax({ country, vatIds: ["DE123456789"] }, 10_000)).toEqual({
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
