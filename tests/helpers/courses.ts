/**
 * Course and seat seeding.
 *
 * Courses are global (they are not owned by an organization), seats are not:
 * a seat always belongs to one organization and one course. `seedCourse` writes
 * both in one call so a spec can go straight to assigning, ordering or
 * inspecting seats.
 */

import { randomUUID } from "node:crypto";
import type { Course, Currency, Seat } from "@prisma/client";
import type { FakeServices } from "../fakes/fake-services";
import { mintStripeProductId } from "./billing";
import { prisma } from "./db";

export type SeedPrice = {
  /** Amount in the currency's minor unit (cents). */
  amount: number;
  currency: Currency;
  /** Defaults to a unique fake `price_test_…` id; no Stripe call is made. */
  stripePriceId?: string;
};

export type SeedCourseOptions = {
  /** Organization the seats belong to. Omit to seed a course with no seats. */
  organizationId?: string;
  /** How many empty (unassigned) seats to create. Defaults to `0`. */
  seats?: number;
  /** Course name. Defaults to a unique `Test Course <uuid>`. */
  name?: string;
  /** Course slug. Defaults to a unique `test-course-<uuid>`; the column is unique. */
  slug?: string;
  /**
   * Stripe product the course sells. Defaults to a unique `prod_test_…`; pass
   * one to line a course up with a product the fake Stripe server already
   * knows, for instance to seed the course only after a webhook looked for it.
   */
  stripeProductId?: string;
  /** Defaults to a single 100.00 USD price. */
  prices?: SeedPrice[];
  /**
   * Cover image. Defaults to a `files.stripe.com` URL (an allowed remote
   * pattern in `next.config.mjs`), because `next/image` rejects an empty `src`
   * and every course card renders one. The image itself never loads in the
   * offline sandbox, which is fine: the card shows its skeleton.
   */
  imageUrl?: string;
};

export type SeededCourse = {
  course: Course;
  /** The empty seats created for the organization, in creation order. */
  seats: Seat[];
};

/**
 * Seeds a course with prices and `seats` empty seats for an organization.
 *
 * ```ts
 * const org = await seedOrganization();
 * const { course, seats } = await seedCourse({
 *   organizationId: org.organization.id,
 *   seats: 3,
 *   prices: [{ amount: 25_000, currency: "eur" }],
 * });
 * ```
 *
 * Seats come back with `learnerId` and `assignedAt` null; use
 * `backdateSeatAssignment` to give one an assignment timestamp in the past.
 */
export async function seedCourse(
  options: SeedCourseOptions = {},
): Promise<SeededCourse> {
  const {
    organizationId,
    seats: seatCount = 0,
    name = `Test Course ${randomUUID()}`,
    slug = `test-course-${randomUUID()}`,
    stripeProductId = mintStripeProductId(),
    prices = [{ amount: 10_000, currency: "usd" as Currency }],
    imageUrl = "https://files.stripe.com/test-course-cover.png",
  } = options;

  const course = await prisma.course.create({
    data: {
      name,
      slug,
      imageUrl,
      stripeProductId,
      prices: prices.map((price) => ({
        amount: price.amount,
        currency: price.currency,
        stripePriceId:
          price.stripePriceId ?? `price_test_${randomUUID().replace(/-/g, "")}`,
      })),
    },
  });

  if (!organizationId || seatCount < 1) {
    return { course, seats: [] };
  }

  await prisma.seat.createMany({
    // `learnerId` and `assignedAt` are written explicitly, exactly as the app
    // writes them: Prisma's MongoDB connector reads a `null` filter as "the
    // field is set to null", so a document that simply omits the field is
    // invisible to the `learnerId: null` guard the atomic seat claim relies on.
    data: Array.from({ length: seatCount }, () => ({
      organizationId,
      courseId: course.id,
      learnerId: null,
      assignedAt: null,
    })),
  });

  const seats = await prisma.seat.findMany({
    where: { organizationId, courseId: course.id },
  });

  return { course, seats };
}

export type SeedStripeCourseOptions = Omit<
  SeedCourseOptions,
  "prices" | "stripeProductId"
> & {
  prices: [SeedPrice, ...SeedPrice[]];
  metadata?: Record<string, string>;
};

export type SeededStripeCourse = SeededCourse & {
  priceIdIn: (currency: Currency) => string;
};

export async function seedStripeCourse(
  fake: FakeServices,
  options: SeedStripeCourseOptions,
): Promise<SeededStripeCourse> {
  const { prices, metadata, ...courseOptions } = options;
  const name = courseOptions.name ?? `Test Course ${randomUUID()}`;
  const [first, ...rest] = prices;

  const { productId, priceId, extraPriceIds } = fake.stripe.seedProduct({
    name,
    metadata,
    currency: first.currency,
    unitAmount: first.amount,
    prices: rest.map((price) => ({
      currency: price.currency,
      unitAmount: price.amount,
    })),
  });
  const priceIds = [priceId, ...extraPriceIds];

  const seeded = await seedCourse({
    ...courseOptions,
    name,
    stripeProductId: productId,
    prices: prices.map((price, index) => ({
      ...price,
      stripePriceId: priceIds[index],
    })),
  });

  const priceIdIn = (currency: Currency) => {
    const price = seeded.course.prices.find(
      (candidate) => candidate.currency === currency,
    );

    if (!price) {
      throw new Error(`${name} has no ${currency} price`);
    }

    return price.stripePriceId;
  };

  return { ...seeded, priceIdIn };
}
