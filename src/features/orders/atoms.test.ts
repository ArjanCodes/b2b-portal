import { createStore } from "jotai";
import { describe, expect, it } from "vitest";
import {
  countryAtom,
  discountInfoAtom,
  organizationDiscountAtom,
  priceBreakdownAtom,
  promoCodeDiscountAtom,
  quantityAtom,
  taxInfoAtom,
  unitPriceAtom,
} from "@/features/orders/atoms";

/**
 * Characterization tests for the current client-side order pricing (issue #100).
 * They pin the exact numbers the order page shows today so the planned
 * refactor (a pure, cents-based pricing function) can prove it reproduces
 * them. The breakdown atoms work in EUROS (unit price atom is cents, the
 * derived breakdown divides by 100); assertions mirror that as-is.
 *
 * When the atoms are replaced, port each case to pricing.test.ts with the
 * euro amounts converted to integer cents. Known intentional one-cent
 * deviations (rounding intermediates to cents) are flagged inline.
 */

type Setup = {
  unitPrice?: number; // cents, as hydrated from course.prices
  quantity?: number;
  country?: string;
  organizationDiscount?: number;
  promoDiscount?: number;
};

function setup({
  unitPrice = 10_000,
  quantity = 1,
  country = "NL",
  organizationDiscount = 0,
  promoDiscount = 0,
}: Setup = {}) {
  const store = createStore();
  store.set(unitPriceAtom, unitPrice);
  store.set(quantityAtom, quantity);
  store.set(countryAtom, country);
  store.set(organizationDiscountAtom, organizationDiscount);
  store.set(promoCodeDiscountAtom, {
    status: promoDiscount > 0 ? "valid" : "idle",
    discountPercentage: promoDiscount,
  });
  return store;
}

function expectBreakdown(
  store: ReturnType<typeof setup>,
  expected: {
    lineItemAmount: number;
    discountAmount: number;
    discountPercentage: number;
    discountType: string;
    subtotal: number;
    taxAmount: number;
    taxPercentage: number;
    taxType: string;
    total: number;
  },
) {
  const b = store.get(priceBreakdownAtom);
  expect(b.lineItemAmount).toBeCloseTo(expected.lineItemAmount, 6);
  expect(b.discount.amount).toBeCloseTo(expected.discountAmount, 6);
  expect(b.discount.percentage).toBe(expected.discountPercentage);
  expect(b.discount.type).toBe(expected.discountType);
  expect(b.subtotal).toBeCloseTo(expected.subtotal, 6);
  expect(b.tax.amount).toBeCloseTo(expected.taxAmount, 6);
  expect(b.tax.percentage).toBe(expected.taxPercentage);
  expect(b.tax.type).toBe(expected.taxType);
  expect(b.total).toBeCloseTo(expected.total, 6);
}

describe("atom defaults", () => {
  it("defaults to quantity 2, unit price 0, country NL", () => {
    const store = createStore();
    expect(store.get(quantityAtom)).toBe(2);
    expect(store.get(unitPriceAtom)).toBe(0);
    expect(store.get(countryAtom)).toBe("NL");
  });
});

describe("taxInfoAtom", () => {
  it.each([
    ["NL", 21, "exclusive"],
    ["DE", 0, "reverse-charge"],
    ["FR", 0, "reverse-charge"],
    ["US", 0, "zero-rated"],
    ["GB", 0, "zero-rated"],
  ])("%s -> %s%% %s", (country, percentage, type) => {
    const store = setup({ country });
    expect(store.get(taxInfoAtom)).toEqual({ percentage, type });
  });
});

describe("discountInfoAtom", () => {
  it("computes the discounted unit price in cents, unrounded", () => {
    // 9999 cents at the 10% volume tier -> 8999.1 (UnitPrice rounds at render).
    const store = setup({ unitPrice: 9_999, quantity: 5 });
    expect(store.get(discountInfoAtom)).toEqual({
      discountPercentage: 10,
      discountType: "volume",
      discountedUnitPrice: expect.closeTo(8_999.1, 6),
    });
  });

  it("applies the promo percentage regardless of validation status", () => {
    // The atom reads discountPercentage without checking status; only the UI
    // resets it to 0 on invalid codes.
    const store = setup({ quantity: 1 });
    store.set(promoCodeDiscountAtom, {
      status: "invalid",
      discountPercentage: 25,
    });
    expect(store.get(discountInfoAtom).discountPercentage).toBe(25);
    expect(store.get(discountInfoAtom).discountType).toBe("promo");
  });
});

describe("priceBreakdownAtom (euros)", () => {
  it("NL, quantity 1, no discount", () => {
    expectBreakdown(setup({ quantity: 1 }), {
      lineItemAmount: 100,
      discountAmount: 0,
      discountPercentage: 0,
      discountType: "none",
      subtotal: 100,
      taxAmount: 21,
      taxPercentage: 21,
      taxType: "exclusive",
      total: 121,
    });
  });

  it("NL, quantity 5, 10% volume tier", () => {
    expectBreakdown(setup({ quantity: 5 }), {
      lineItemAmount: 500,
      discountAmount: 50,
      discountPercentage: 10,
      discountType: "volume",
      subtotal: 450,
      taxAmount: 94.5,
      taxPercentage: 21,
      taxType: "exclusive",
      total: 544.5,
    });
  });

  it("NL, quantity 10, 15% volume tier", () => {
    expectBreakdown(setup({ quantity: 10 }), {
      lineItemAmount: 1_000,
      discountAmount: 150,
      discountPercentage: 15,
      discountType: "volume",
      subtotal: 850,
      taxAmount: 178.5,
      taxPercentage: 21,
      taxType: "exclusive",
      total: 1_028.5,
    });
  });

  it("NL, quantity 25, 20% volume tier", () => {
    expectBreakdown(setup({ quantity: 25 }), {
      lineItemAmount: 2_500,
      discountAmount: 500,
      discountPercentage: 20,
      discountType: "volume",
      subtotal: 2_000,
      taxAmount: 420,
      taxPercentage: 21,
      taxType: "exclusive",
      total: 2_420,
    });
  });

  it("NL, quantity 100, capped at the 20% tier", () => {
    expectBreakdown(setup({ quantity: 100 }), {
      lineItemAmount: 10_000,
      discountAmount: 2_000,
      discountPercentage: 20,
      discountType: "volume",
      subtotal: 8_000,
      taxAmount: 1_680,
      taxPercentage: 21,
      taxType: "exclusive",
      total: 9_680,
    });
  });

  it("NL, organization discount beats the volume tier", () => {
    expectBreakdown(setup({ quantity: 5, organizationDiscount: 30 }), {
      lineItemAmount: 500,
      discountAmount: 150,
      discountPercentage: 30,
      discountType: "organization",
      subtotal: 350,
      taxAmount: 73.5,
      taxPercentage: 21,
      taxType: "exclusive",
      total: 423.5,
    });
  });

  it("NL, promo discount beats the volume tier", () => {
    expectBreakdown(setup({ quantity: 5, promoDiscount: 25 }), {
      lineItemAmount: 500,
      discountAmount: 125,
      discountPercentage: 25,
      discountType: "promo",
      subtotal: 375,
      taxAmount: 78.75,
      taxPercentage: 21,
      taxType: "exclusive",
      total: 453.75,
    });
  });

  it("NL, promo wins a tie with the organization discount", () => {
    const store = setup({
      quantity: 1,
      organizationDiscount: 30,
      promoDiscount: 30,
    });
    expect(store.get(priceBreakdownAtom).discount.type).toBe("promo");
    expect(store.get(priceBreakdownAtom).discount.percentage).toBe(30);
  });

  it("NL, fractional 12.5% organization discount", () => {
    expectBreakdown(setup({ quantity: 1, organizationDiscount: 12.5 }), {
      lineItemAmount: 100,
      discountAmount: 12.5,
      discountPercentage: 12.5,
      discountType: "organization",
      subtotal: 87.5,
      taxAmount: 18.375,
      taxPercentage: 21,
      taxType: "exclusive",
      total: 105.875,
    });
  });

  it("NL, fractional unit price keeps sub-cent precision", () => {
    // Rendered via formatCurrencyFromCents(x * 100) this shows a 544.45 total.
    // The cents-based engine will round each step and land on 544.44; that
    // one-cent difference is an accepted change when porting this case.
    expectBreakdown(setup({ unitPrice: 9_999, quantity: 5 }), {
      lineItemAmount: 499.95,
      discountAmount: 49.995,
      discountPercentage: 10,
      discountType: "volume",
      subtotal: 449.955,
      taxAmount: 94.49055,
      taxPercentage: 21,
      taxType: "exclusive",
      total: 544.44555,
    });
  });

  it("DE, reverse-charge with the 10% volume tier", () => {
    expectBreakdown(setup({ country: "DE", quantity: 5 }), {
      lineItemAmount: 500,
      discountAmount: 50,
      discountPercentage: 10,
      discountType: "volume",
      subtotal: 450,
      taxAmount: 0,
      taxPercentage: 0,
      taxType: "reverse-charge",
      total: 450,
    });
  });

  it("US, zero-rated with the 10% volume tier", () => {
    expectBreakdown(setup({ country: "US", quantity: 5 }), {
      lineItemAmount: 500,
      discountAmount: 50,
      discountPercentage: 10,
      discountType: "volume",
      subtotal: 450,
      taxAmount: 0,
      taxPercentage: 0,
      taxType: "zero-rated",
      total: 450,
    });
  });

  it("GB, zero-rated, quantity 1, no discount", () => {
    expectBreakdown(setup({ country: "GB", quantity: 1 }), {
      lineItemAmount: 100,
      discountAmount: 0,
      discountPercentage: 0,
      discountType: "none",
      subtotal: 100,
      taxAmount: 0,
      taxPercentage: 0,
      taxType: "zero-rated",
      total: 100,
    });
  });

  it("yields zeros (never NaN) for the default zero unit price", () => {
    expectBreakdown(setup({ unitPrice: 0, quantity: 25 }), {
      lineItemAmount: 0,
      discountAmount: 0,
      discountPercentage: 20,
      discountType: "volume",
      subtotal: 0,
      taxAmount: 0,
      taxPercentage: 21,
      taxType: "exclusive",
      total: 0,
    });
  });
});
