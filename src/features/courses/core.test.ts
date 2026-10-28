import { Currency, type Price } from "@prisma/client";
import { describe, expect, test } from "vitest";
import { isOrderableIn, priceInCurrency } from "./core";

const eurPrice: Price = {
  stripePriceId: "price_eur",
  amount: 129900,
  currency: Currency.eur,
};
const usdPrice: Price = {
  stripePriceId: "price_usd",
  amount: 139900,
  currency: Currency.usd,
};

describe("priceInCurrency", () => {
  test("finds the EUR price of a EUR-only course", () => {
    const course = { prices: [eurPrice] };

    expect(priceInCurrency(course, Currency.eur)).toEqual(eurPrice);
    expect(priceInCurrency(course, Currency.usd)).toBeUndefined();
  });

  test("finds each price of a course with both currencies", () => {
    const course = { prices: [eurPrice, usdPrice] };

    expect(priceInCurrency(course, Currency.eur)).toEqual(eurPrice);
    expect(priceInCurrency(course, Currency.usd)).toEqual(usdPrice);
  });

  test("returns nothing for a course without prices", () => {
    expect(priceInCurrency({ prices: [] }, Currency.eur)).toBeUndefined();
  });
});

describe("isOrderableIn", () => {
  test("is true only for currencies the course has a price in", () => {
    const course = { prices: [eurPrice] };

    expect(isOrderableIn(course, Currency.eur)).toBe(true);
    expect(isOrderableIn(course, Currency.usd)).toBe(false);
    expect(isOrderableIn({ prices: [] }, Currency.eur)).toBe(false);
  });
});
