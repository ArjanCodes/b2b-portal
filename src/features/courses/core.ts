import type { Course, Currency, Price } from "@prisma/client";

export const priceInCurrency = (
  course: Pick<Course, "prices">,
  currency: Currency,
): Price | undefined =>
  course.prices.find((price) => price.currency === currency);

export const isOrderableIn = (
  course: Pick<Course, "prices">,
  currency: Currency,
): boolean => priceInCurrency(course, currency) !== undefined;
