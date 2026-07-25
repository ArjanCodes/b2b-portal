import { describe, expect, it } from "vitest";
import type {
  OrderPricing,
  OrderPricingInput,
} from "@/features/orders/pricing";
import { buildOrderPricing, clampQuantity } from "@/features/orders/pricing";

/**
 * Ported from the atoms.test.ts characterization suite (issue #100), with the
 * euro amounts converted to integer cents. Every case matches the old
 * atom-based preview to the displayed cent, except the flagged fractional
 * unit-price case where rounding intermediates to cents shifts the total by
 * one cent (an accepted change).
 */

// 100.00 EUR unit price unless a case says otherwise.
const UNIT = 10_000;

const input = (overrides: Partial<OrderPricingInput>): OrderPricingInput => ({
  unitPriceCents: UNIT,
  quantity: 1,
  country: "NL",
  orgDiscountPct: 0,
  promoDiscountPct: 0,
  ...overrides,
});

describe("buildOrderPricing", () => {
  it("NL, quantity 1, no discount", () => {
    expect(buildOrderPricing(input({ quantity: 1 }))).toEqual<OrderPricing>({
      quantity: 1,
      unitPrice: UNIT,
      discountedUnitPrice: UNIT,
      lineItem: 10_000,
      discount: { type: "none", pct: 0, amount: 0 },
      tax: { type: "exclusive", pct: 21, amount: 2_100 },
      subtotal: 10_000,
      total: 12_100,
    });
  });

  it("NL, quantity 5, 10% volume tier", () => {
    expect(buildOrderPricing(input({ quantity: 5 }))).toEqual<OrderPricing>({
      quantity: 5,
      unitPrice: UNIT,
      discountedUnitPrice: 9_000,
      lineItem: 50_000,
      discount: { type: "volume", pct: 10, amount: 5_000 },
      tax: { type: "exclusive", pct: 21, amount: 9_450 },
      subtotal: 45_000,
      total: 54_450,
    });
  });

  // [country, taxType, quantity, discountType, pct]
  const matrix: Array<
    [
      string,
      OrderPricing["tax"]["type"],
      number,
      OrderPricing["discount"]["type"],
      number,
    ]
  > = [
    ["NL", "exclusive", 1, "none", 0],
    ["NL", "exclusive", 5, "volume", 10],
    ["NL", "exclusive", 10, "volume", 15],
    ["NL", "exclusive", 25, "volume", 20],
    ["NL", "exclusive", 100, "volume", 20],
    ["DE", "reverse-charge", 5, "volume", 10],
    ["FR", "reverse-charge", 10, "volume", 15],
    ["US", "zero-rated", 5, "volume", 10],
    ["GB", "zero-rated", 1, "none", 0],
  ];

  it.each(
    matrix,
  )("%s / quantity %s -> %s tax, %s discount at %s%%", (country, taxType, quantity, discountType, pct) => {
    const pricing = buildOrderPricing(input({ country, quantity }));
    const lineItem = UNIT * quantity;
    const discountAmount = Math.round((lineItem * pct) / 100);
    const subtotal = lineItem - discountAmount;
    const taxAmount = taxType === "exclusive" ? Math.round(subtotal * 0.21) : 0;

    expect(pricing).toEqual<OrderPricing>({
      quantity,
      unitPrice: UNIT,
      discountedUnitPrice: Math.round(UNIT * (1 - pct / 100)),
      lineItem,
      discount: { type: discountType, pct, amount: discountAmount },
      tax: {
        type: taxType,
        pct: taxType === "exclusive" ? 21 : 0,
        amount: taxAmount,
      },
      subtotal,
      total: subtotal + taxAmount,
    });
  });

  it("NL, organization discount beats the volume tier", () => {
    expect(
      buildOrderPricing(input({ quantity: 5, orgDiscountPct: 30 })),
    ).toEqual<OrderPricing>({
      quantity: 5,
      unitPrice: UNIT,
      discountedUnitPrice: 7_000,
      lineItem: 50_000,
      discount: { type: "organization", pct: 30, amount: 15_000 },
      tax: { type: "exclusive", pct: 21, amount: 7_350 },
      subtotal: 35_000,
      total: 42_350,
    });
  });

  it("NL, promo discount beats the volume tier", () => {
    expect(
      buildOrderPricing(input({ quantity: 5, promoDiscountPct: 25 })),
    ).toEqual<OrderPricing>({
      quantity: 5,
      unitPrice: UNIT,
      discountedUnitPrice: 7_500,
      lineItem: 50_000,
      discount: { type: "promo", pct: 25, amount: 12_500 },
      tax: { type: "exclusive", pct: 21, amount: 7_875 },
      subtotal: 37_500,
      total: 45_375,
    });
  });

  it("NL, promo wins a tie with the organization discount", () => {
    const pricing = buildOrderPricing(
      input({ quantity: 1, orgDiscountPct: 30, promoDiscountPct: 30 }),
    );
    expect(pricing.discount.type).toBe("promo");
    expect(pricing.discount.pct).toBe(30);
  });

  it("NL, organization wins a tie with the volume tier", () => {
    const pricing = buildOrderPricing(
      input({ quantity: 10, orgDiscountPct: 15 }),
    );
    expect(pricing.discount.type).toBe("organization");
    expect(pricing.discount.pct).toBe(15);
  });

  it("NL, fractional 12.5% organization discount stays integer cents", () => {
    expect(
      buildOrderPricing(input({ quantity: 1, orgDiscountPct: 12.5 })),
    ).toEqual<OrderPricing>({
      quantity: 1,
      unitPrice: UNIT,
      discountedUnitPrice: 8_750,
      lineItem: 10_000,
      discount: { type: "organization", pct: 12.5, amount: 1_250 },
      tax: { type: "exclusive", pct: 21, amount: 1_838 },
      subtotal: 8_750,
      total: 10_588,
    });
  });

  it("NL, fractional unit price rounds each step to integer cents", () => {
    // The atom implementation carried sub-cent precision and displayed a
    // 544.45 total for this case; rounding intermediates lands on 544.44.
    // Accepted one-cent change, flagged in the characterization suite.
    expect(
      buildOrderPricing(input({ unitPriceCents: 9_999, quantity: 5 })),
    ).toEqual<OrderPricing>({
      quantity: 5,
      unitPrice: 9_999,
      discountedUnitPrice: 8_999,
      lineItem: 49_995,
      discount: { type: "volume", pct: 10, amount: 5_000 },
      tax: { type: "exclusive", pct: 21, amount: 9_449 },
      subtotal: 44_995,
      total: 54_444,
    });
  });

  it("treats a missing country as NL", () => {
    expect(buildOrderPricing(input({ country: null })).tax.type).toBe(
      "exclusive",
    );
    expect(buildOrderPricing(input({ country: undefined })).tax.type).toBe(
      "exclusive",
    );
  });

  it("yields all zeros (never NaN) for a zero unit price", () => {
    expect(
      buildOrderPricing(input({ unitPriceCents: 0, quantity: 25 })),
    ).toEqual<OrderPricing>({
      quantity: 25,
      unitPrice: 0,
      discountedUnitPrice: 0,
      lineItem: 0,
      discount: { type: "volume", pct: 20, amount: 0 },
      tax: { type: "exclusive", pct: 21, amount: 0 },
      subtotal: 0,
      total: 0,
    });
  });
});

describe("clampQuantity", () => {
  it.each([
    [1, 1],
    [100, 100],
    [0, 1],
    [-5, 1],
    [101, 100],
    [2.6, 3],
    [Number.NaN, 1],
    [Number.POSITIVE_INFINITY, 1],
  ])("clamps %s to %s", (raw, expected) => {
    expect(clampQuantity(raw)).toBe(expected);
  });
});
