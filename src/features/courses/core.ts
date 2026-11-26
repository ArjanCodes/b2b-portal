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

export const isListedCourse = (
  course: Pick<Course, "id" | "archived" | "prices">,
  {
    ownedCourseIds,
    currency,
    onlyOwned,
  }: { ownedCourseIds: Set<string>; currency: Currency; onlyOwned: boolean },
): boolean =>
  ownedCourseIds.has(course.id) ||
  (!onlyOwned && !course.archived && isOrderableIn(course, currency));

export const productIdPricedIn = (
  courses: Pick<Course, "prices" | "stripeProductId">[],
  currency: Currency | undefined,
  currentProductId: string,
): string => {
  if (!currency) return "";

  const priced = courses.filter((course) => isOrderableIn(course, currency));

  return priced.some((course) => course.stripeProductId === currentProductId)
    ? currentProductId
    : (priced[0]?.stripeProductId ?? "");
};
