import { describe, expect, it } from "vitest";
import { calculateTax } from "@/features/orders/core";

describe("calculateTax", () => {
  it("applies 21% exclusive VAT for NL", () => {
    expect(calculateTax("NL", 10_000)).toEqual({
      amountTotal: 12_100,
      tax: { amount: 2_100, pct: 21, type: "exclusive" },
    });
  });

  it("rounds the NL VAT amount to integer cents", () => {
    // 999 * 0.21 = 209.79 -> 210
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
