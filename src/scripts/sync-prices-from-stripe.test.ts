import { type Course, Currency } from "@prisma/client";
import type Stripe from "stripe";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { getCourses, updateCourseById } from "@/features/courses/db";
import stripe from "@/lib/integrations/stripe";
import {
  pricesFromStripe,
  syncPricesFromStripe,
} from "./sync-prices-from-stripe";

vi.mock("@/lib/integrations/stripe", () => ({
  default: { prices: { list: vi.fn() } },
}));

vi.mock("@/features/courses/db", () => ({
  getCourses: vi.fn(),
  updateCourseById: vi.fn(),
}));

vi.mock("@/lib/helpers/logger", () => ({
  logger: { info: vi.fn(), error: vi.fn() },
}));

const stripePrice = (overrides: Partial<Stripe.Price>) =>
  ({
    id: "price_eur",
    active: true,
    currency: "eur",
    type: "one_time",
    unit_amount: 129900,
    ...overrides,
  }) as Stripe.Price;

const eur = stripePrice({ id: "price_eur", currency: "eur" });
const usd = stripePrice({
  id: "price_usd",
  currency: "usd",
  unit_amount: 139900,
});

describe("pricesFromStripe", () => {
  test("keeps one price per supported currency", () => {
    expect(pricesFromStripe([eur, usd])).toEqual({
      prices: [
        { stripePriceId: "price_eur", amount: 129900, currency: Currency.eur },
        { stripePriceId: "price_usd", amount: 139900, currency: Currency.usd },
      ],
    });
  });

  test("ignores inactive prices", () => {
    expect(
      pricesFromStripe([eur, stripePrice({ id: "price_old", active: false })]),
    ).toEqual({
      prices: [
        { stripePriceId: "price_eur", amount: 129900, currency: Currency.eur },
      ],
    });
  });

  test("ignores unsupported currencies", () => {
    expect(
      pricesFromStripe([stripePrice({ id: "price_gbp", currency: "gbp" })]),
    ).toEqual({ prices: [] });
  });

  test("ignores recurring prices", () => {
    expect(
      pricesFromStripe([stripePrice({ id: "price_sub", type: "recurring" })]),
    ).toEqual({ prices: [] });
  });

  test("rejects two prices in one currency", () => {
    const result = pricesFromStripe([eur, stripePrice({ id: "price_eur_2" })]);

    expect(result).toEqual({ error: expect.stringContaining("price_eur") });
    expect(result).toEqual({ error: expect.stringContaining("price_eur_2") });
  });
});

describe("syncPricesFromStripe", () => {
  const course = {
    id: "course_1",
    name: "Course",
    stripeProductId: "prod_1",
    prices: [
      {
        stripePriceId: "price_archived",
        amount: 99900,
        currency: Currency.eur,
      },
    ],
  } as Course;
  const placeholder = {
    id: "course_2",
    name: "Pending",
    stripeProductId: "pending:123",
    prices: [],
  } as unknown as Course;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCourses).mockResolvedValue([course, placeholder]);
    vi.mocked(stripe.prices.list).mockResolvedValue({
      data: [eur, usd],
      has_more: false,
    } as never);
  });

  test("dry run writes nothing", async () => {
    expect(await syncPricesFromStripe()).toEqual({
      synced: 1,
      skipped: 0,
      unchanged: 0,
    });
    expect(updateCourseById).not.toHaveBeenCalled();
  });

  test("a real run replaces prices for real Stripe products only", async () => {
    await syncPricesFromStripe(false);

    expect(stripe.prices.list).toHaveBeenCalledTimes(1);
    expect(stripe.prices.list).toHaveBeenCalledWith(
      expect.objectContaining({ product: "prod_1", active: true }),
    );
    expect(updateCourseById).toHaveBeenCalledExactlyOnceWith("course_1", {
      prices: [
        { stripePriceId: "price_eur", amount: 129900, currency: Currency.eur },
        { stripePriceId: "price_usd", amount: 139900, currency: Currency.usd },
      ],
    });
  });

  test("writes an empty list when the product has no active prices", async () => {
    vi.mocked(stripe.prices.list).mockResolvedValue({
      data: [],
      has_more: false,
    } as never);

    await syncPricesFromStripe(false);

    expect(updateCourseById).toHaveBeenCalledWith("course_1", { prices: [] });
  });

  test("skips a course with duplicate currencies without writing", async () => {
    vi.mocked(stripe.prices.list).mockResolvedValue({
      data: [eur, stripePrice({ id: "price_eur_2" })],
      has_more: false,
    } as never);

    expect(await syncPricesFromStripe(false)).toEqual({
      synced: 0,
      skipped: 1,
      unchanged: 0,
    });
    expect(updateCourseById).not.toHaveBeenCalled();
  });
});
