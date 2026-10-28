import { Currency, type Price } from "@prisma/client";
import type Stripe from "stripe";
import { getCourses, updateCourseById } from "@/features/courses/db";
import { logger } from "@/lib/helpers/logger";
import stripe from "@/lib/integrations/stripe";
import {
  collectPages,
  STRIPE_PAGE_SIZE,
} from "@/lib/integrations/stripe-pagination";
import { PLACEHOLDER_PREFIX } from "./add-courses";

const isCurrency = (value: string): value is Currency =>
  Object.values(Currency).some((currency) => currency === value);

export const pricesFromStripe = (
  stripePrices: Stripe.Price[],
): { prices: Price[] } | { error: string } => {
  const prices: Price[] = [];

  for (const { id, active, currency, type, unit_amount } of stripePrices) {
    if (
      !active ||
      type !== "one_time" ||
      unit_amount === null ||
      !isCurrency(currency)
    ) {
      continue;
    }

    const duplicate = prices.find((price) => price.currency === currency);
    if (duplicate) {
      return {
        error: `Two active ${currency} prices: ${duplicate.stripePriceId} and ${id}`,
      };
    }

    prices.push({ stripePriceId: id, amount: unit_amount, currency });
  }

  return { prices };
};

const listActivePrices = (product: string) =>
  collectPages((startingAfter) =>
    stripe.prices.list({
      product,
      active: true,
      limit: STRIPE_PAGE_SIZE,
      starting_after: startingAfter,
    }),
  );

const describePrices = (prices: Price[]) =>
  prices.length === 0
    ? "none"
    : prices
        .map(
          (price) =>
            `${price.amount} ${price.currency} (${price.stripePriceId})`,
        )
        .join(", ");

const samePrices = (a: Price[], b: Price[]) =>
  a.length === b.length &&
  a.every((price) =>
    b.some(
      (other) =>
        other.stripePriceId === price.stripePriceId &&
        other.amount === price.amount &&
        other.currency === price.currency,
    ),
  );

/**
 * Stripe is the source of truth for course prices. For each course linked to
 * a real Stripe product, replaces `prices` with the product's active one-time
 * prices in a supported currency. A course with two such prices in one
 * currency is skipped and keeps its stored prices.
 *
 * @param dryRun when true (default), logs the planned change per course
 *   without writing to the database.
 */
export const syncPricesFromStripe = async (dryRun: boolean = true) => {
  const courses = (await getCourses()).filter(
    (course) => !course.stripeProductId.startsWith(PLACEHOLDER_PREFIX),
  );

  logger.info(
    `Syncing prices from Stripe for ${courses.length} course(s)${dryRun ? " (dry run)" : ""}`,
  );

  let synced = 0;
  let skipped = 0;
  let unchanged = 0;

  for (const course of courses) {
    try {
      const result = pricesFromStripe(
        await listActivePrices(course.stripeProductId),
      );

      if ("error" in result) {
        logger.error(
          `Skipping course "${course.name}" (${course.id}): ${result.error}`,
        );
        skipped++;
        continue;
      }

      if (samePrices(course.prices, result.prices)) {
        logger.info(
          `Course "${course.name}" (${course.id}) unchanged: ${describePrices(course.prices)}`,
        );
        unchanged++;
        continue;
      }

      logger.info(
        `${dryRun ? "[dry run] " : ""}Course "${course.name}" (${course.id}): ${describePrices(course.prices)} -> ${describePrices(result.prices)}`,
      );

      if (!dryRun) {
        await updateCourseById(course.id, { prices: result.prices });
      }
      synced++;
    } catch (error) {
      logger.error(`Failed to sync prices for course ${course.id}:`, error);
      skipped++;
    }
  }

  logger.info(
    `Price sync complete. ${dryRun ? "Would sync" : "Synced"}: ${synced}, Skipped: ${skipped}, Unchanged: ${unchanged}`,
  );

  return { synced, skipped, unchanged };
};
