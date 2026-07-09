import type { Currency, Prisma } from "@prisma/client";
import db from "@/lib/db";
import { logger } from "@/lib/helpers/logger";
import { getOffer } from "@/lib/integrations/kajabi";

export interface CourseSeed {
  offerId: string;
  name: string;
  slug: string;
  priceInCents: number;
  currency: Currency;
}

// The courses to add (as archived), keyed by their Kajabi offer id. `name` and
// `slug` are the source of truth (they differ from the Kajabi offer titles).
// The price is created in Stripe and attached to the course in step 2.
export const COURSE_SEEDS: CourseSeed[] = [
  {
    offerId: "2151207259",
    name: "Software Design Mastery - BASIC",
    slug: "sdm-basic",
    priceInCents: 79900, // €799.00
    currency: "eur",
  },
  {
    offerId: "2151207249",
    name: "Software Design Mastery - COMPLETE",
    slug: "sdm-complete",
    priceInCents: 129900, // €1299.00
    currency: "eur",
  },
];

// Marker for the stripeProductId until the real Stripe product is created and
// linked in step 2 (see sync-courses-stripe.ts).
export const PLACEHOLDER_PREFIX = "pending:";

/**
 * Step 1 of a two-step process. Creates the courses identified by OFFER_IDS in
 * the `courses` collection as archived, with an empty description (to be filled
 * in manually) and a placeholder `stripeProductId`. Step 2
 * (sync-courses-stripe.ts) creates the Stripe products and links them.
 *
 * @param dryRun when true (default), logs what would be created without writing.
 */
export const addCourses = async (dryRun: boolean = true) => {
  logger.info(
    `Step 1: creating ${COURSE_SEEDS.length} archived course(s)${dryRun ? " (dry run)" : ""}`,
  );

  let created = 0;
  let skipped = 0;

  for (const { offerId, name, slug } of COURSE_SEEDS) {
    try {
      const existing = await db.course.findUnique({ where: { slug } });
      if (existing) {
        logger.info(
          `Course "${slug}" already exists (${existing.id}). Skipping.`,
        );
        skipped++;
        continue;
      }

      const offer = await getOffer(offerId);

      const input: Prisma.CourseCreateInput = {
        name,
        slug,
        description: null,
        imageUrl: offer.imageUrl,
        metadata: { offer_id: offerId, slug },
        stripeProductId: `${PLACEHOLDER_PREFIX}${offerId}`,
        archived: true,
        prices: [],
      };

      if (dryRun) {
        logger.info(
          `[dry run] Would create archived course for offer ${offerId}: ${JSON.stringify(input)}`,
        );
        created++;
        continue;
      }

      const course = await db.course.create({ data: input });
      logger.info(
        `Created archived course "${name}" (${course.id}, offer ${offerId})`,
      );
      created++;
    } catch (error) {
      logger.error(`Failed to create course for offer ${offerId}:`, error);
      skipped++;
    }
  }

  logger.info(
    `Step 1 complete. ${dryRun ? "Would create" : "Created"}: ${created}, Skipped: ${skipped}`,
  );

  return { created, skipped, total: COURSE_SEEDS.length };
};
