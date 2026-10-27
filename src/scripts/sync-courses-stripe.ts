import db from "@/lib/db";
import { logger } from "@/lib/helpers/logger";
import stripe from "@/lib/integrations/stripe";
import { COURSE_SEEDS, PLACEHOLDER_PREFIX, seedMetadata } from "./add-courses";

const SEED_BY_OFFER = new Map(COURSE_SEEDS.map((seed) => [seed.offerId, seed]));

/**
 * Step 2 of a two-step process. For each course still holding a placeholder
 * `stripeProductId` (created by step 1, add-courses.ts), creates a Stripe
 * product + price, overwrites the placeholder with the real product id, and
 * attaches the price to the course. Once the product exists, sync-prices-from-stripe.ts
 * owns the course's prices and this script does not touch them again.
 *
 * @param dryRun when true (default), logs what would happen without writing to
 *   Stripe or the database.
 */
export const syncCoursesToStripe = async (dryRun: boolean = true) => {
  const courses = await db.course.findMany({
    where: { stripeProductId: { startsWith: PLACEHOLDER_PREFIX } },
  });

  logger.info(
    `Step 2: creating Stripe products for ${courses.length} course(s)${dryRun ? " (dry run)" : ""}`,
  );

  let linked = 0;
  let skipped = 0;

  for (const course of courses) {
    try {
      const meta = (course.metadata ?? {}) as {
        offer_id?: string;
        slug?: string;
      };
      const offerId =
        meta.offer_id ??
        course.stripeProductId.slice(PLACEHOLDER_PREFIX.length);
      const seed = SEED_BY_OFFER.get(offerId);
      if (!seed) {
        logger.error(
          `No price defined for offer ${offerId} (course ${course.id}). Skipping.`,
        );
        skipped++;
        continue;
      }

      const metadata = seedMetadata(seed);

      // Idempotency: reuse an existing Stripe product for this offer if a prior
      // run created one but failed before linking it.
      const { data: existing } = await stripe.products.search({
        query: `metadata['offer_id']:'${offerId}'`,
        expand: ["data.default_price"],
      });

      if (dryRun) {
        logger.info(
          `[dry run] Would ${existing.length > 0 ? "reuse" : "create"} Stripe product + ${seed.priceInCents} ${seed.currency} price for course "${course.name}" (${course.id}) and link it. metadata=${JSON.stringify(metadata)}`,
        );
        linked++;
        continue;
      }

      const product =
        existing[0] ??
        (await stripe.products.create({
          name: course.name,
          description: course.description || undefined,
          images: course.imageUrl ? [course.imageUrl] : undefined,
          metadata,
          default_price_data: {
            currency: seed.currency,
            unit_amount: seed.priceInCents,
          },
        }));

      const stripePriceId =
        typeof product.default_price === "string"
          ? product.default_price
          : product.default_price?.id;

      if (!stripePriceId) {
        throw new Error(`No default price on Stripe product ${product.id}`);
      }

      await db.course.update({
        where: { id: course.id },
        data: {
          stripeProductId: product.id,
          prices: [
            {
              stripePriceId,
              amount: seed.priceInCents,
              currency: seed.currency,
            },
          ],
        },
      });

      logger.info(
        `Linked course "${course.name}" (${course.id}) -> Stripe product ${product.id} (${seed.priceInCents} ${seed.currency})`,
      );
      linked++;
    } catch (error) {
      logger.error(`Failed to sync course ${course.id} to Stripe:`, error);
      skipped++;
    }
  }

  logger.info(
    `Step 2 complete. ${dryRun ? "Would link" : "Linked"}: ${linked}, Skipped: ${skipped}`,
  );

  return { linked, skipped, total: courses.length };
};
