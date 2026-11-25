import { Currency, type Price } from "@prisma/client";
import { describe, expect, test } from "vitest";
import {
  isListedCourse,
  isOrderableIn,
  priceInCurrency,
  productIdPricedIn,
} from "./core";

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

describe("productIdPricedIn", () => {
  const architecture = { stripeProductId: "prod_arch", prices: [eurPrice] };
  const designer = {
    stripeProductId: "prod_designer",
    prices: [eurPrice, usdPrice],
  };
  const usdOnly = { stripeProductId: "prod_usd", prices: [usdPrice] };
  const courses = [architecture, designer, usdOnly];

  test("keeps the current course when it has a price in the currency", () => {
    expect(productIdPricedIn(courses, Currency.eur, "prod_designer")).toBe(
      "prod_designer",
    );
  });

  test("falls back to the first priced course otherwise", () => {
    expect(productIdPricedIn(courses, Currency.eur, "prod_usd")).toBe(
      "prod_arch",
    );
    expect(productIdPricedIn(courses, Currency.usd, "")).toBe("prod_designer");
  });

  test("returns nothing without a currency or a priced course", () => {
    expect(productIdPricedIn(courses, undefined, "prod_arch")).toBe("");
    expect(productIdPricedIn([architecture], Currency.usd, "prod_arch")).toBe(
      "",
    );
  });
});

describe("isListedCourse", () => {
  const courses = [
    { id: "live", archived: false, prices: [eurPrice] },
    { id: "archived", archived: true, prices: [eurPrice] },
    { id: "unpriced", archived: false, prices: [usdPrice] },
  ];
  const listed = (ownedCourseIds: Set<string>, onlyOwned: boolean) =>
    courses
      .filter((course) =>
        isListedCourse(course, {
          ownedCourseIds,
          currency: Currency.eur,
          onlyOwned,
        }),
      )
      .map((course) => course.id);

  test("lists only owned courses when filtered to owned", () => {
    expect(listed(new Set(["archived"]), true)).toEqual(["archived"]);
  });

  test("lists the live catalog when nothing is owned", () => {
    expect(listed(new Set(), false)).toEqual(["live"]);
  });

  test("keeps every owned course in Show all, even archived or unpriced ones", () => {
    const owned = new Set(["archived", "unpriced"]);

    expect(listed(owned, false)).toEqual(
      expect.arrayContaining(listed(owned, true)),
    );
    expect(listed(owned, false)).toEqual(["live", "archived", "unpriced"]);
  });
});
