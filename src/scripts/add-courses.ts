import type { Currency, Prisma } from "@prisma/client";
import db from "@/lib/db";
import { logger } from "@/lib/helpers/logger";
import { getOffer } from "@/lib/integrations/kajabi";

export interface CourseSeed {
  offerId: string;
  name: string;
  slug: string;
  // Short inline blurb (the `description` DB field). The long-form markdown
  // lives in src/features/courses/content/{slug}.md.
  description: string;
  priceInCents: number;
  currency: Currency;
  // Seat term in days. Omit for lifetime access.
  durationDays?: number;
  // Overrides the Kajabi offer image.
  imageUrl?: string;
}

// The courses to add (as archived), keyed by their Kajabi offer id. `name`,
// `slug`, and `description` are the source of truth (they differ from the Kajabi
// offer data). The price is created in Stripe and attached to the course in
// step 2.
export const COURSE_SEEDS: CourseSeed[] = [
  {
    offerId: "2151207259",
    name: "Software Design Mastery - BASIC",
    slug: "sdm-basic",
    description:
      "A guided software design path in three levels (Core, System, and Master Designer), with hands-on exercises, a private community, and monthly live sessions.",
    priceInCents: 79900, // €799.00
    currency: "eur",
  },
  {
    offerId: "2151207249",
    name: "Software Design Mastery - COMPLETE",
    slug: "sdm-complete",
    description:
      "A guided software design path in three levels (Core, System, and Master Designer), plus a growing library of mini-courses, a private community, and monthly live sessions.",
    priceInCents: 129900, // €1299.00
    currency: "eur",
  },
  {
    offerId: "2150959786",
    name: "Software Design Mastery - Lifetime Access Pass",
    slug: "sdm-lt",
    description:
      "Lifetime access to a guided software design path in three levels (Core, System, and Master Designer), plus a growing library of courses and a private community.",
    priceInCents: 129900, // €1299.00
    currency: "eur",
    imageUrl: "https://i.ytimg.com/vi/H04A-M1xNl4/maxresdefault.jpg",
  },
  {
    offerId: "2151331957",
    name: "Software Design Mastery - 1-Year Access Pass",
    slug: "sdm-1y",
    description:
      "One year access to a guided software design path in three levels (Core, System, and Master Designer), plus a growing library of courses and a private community.",
    priceInCents: 54900, // €549.00
    currency: "eur",
    durationDays: 365,
    imageUrl: "https://i.ytimg.com/vi/H04A-M1xNl4/maxresdefault.jpg",
  },
];

export const seedMetadata = (seed: CourseSeed): Record<string, string> => ({
  offer_id: seed.offerId,
  slug: seed.slug,
  ...(seed.durationDays ? { duration_days: String(seed.durationDays) } : {}),
});

// Marker for the stripeProductId until the real Stripe product is created and
// linked in step 2 (see sync-courses-stripe.ts).
export const PLACEHOLDER_PREFIX = "pending:";

/**
 * Step 1 of a two-step process. Creates the courses in COURSE_SEEDS in the
 * `courses` collection as archived, with a placeholder `stripeProductId`. Step 2
 * (sync-courses-stripe.ts) creates the Stripe products and links them.
 *
 * If a course already exists (matched by slug), its `description` is backfilled
 * from the seed when it has drifted, so the seed stays the source of truth
 * without needing manual edits.
 *
 * @param dryRun when true (default), logs what would happen without writing.
 */
export const addCourses = async (dryRun: boolean = true) => {
  logger.info(
    `Step 1: seeding ${COURSE_SEEDS.length} archived course(s)${dryRun ? " (dry run)" : ""}`,
  );

  let created = 0;
  let updated = 0;
  let skipped = 0;

  for (const seed of COURSE_SEEDS) {
    const { offerId, name, slug, description } = seed;
    try {
      const existing = await db.course.findUnique({ where: { slug } });
      if (existing) {
        if (existing.description === description) {
          logger.info(
            `Course "${slug}" already up to date (${existing.id}). Skipping.`,
          );
          skipped++;
          continue;
        }

        if (dryRun) {
          logger.info(
            `[dry run] Would backfill description for course "${slug}" (${existing.id}).`,
          );
        } else {
          await db.course.update({
            where: { id: existing.id },
            data: { description },
          });
          logger.info(
            `Backfilled description for course "${slug}" (${existing.id}).`,
          );
        }
        updated++;
        continue;
      }

      const offer = await getOffer(offerId);

      const input: Prisma.CourseCreateInput = {
        name,
        slug,
        description,
        imageUrl: seed.imageUrl ?? offer.imageUrl,
        metadata: seedMetadata(seed),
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
      logger.error(`Failed to seed course for offer ${offerId}:`, error);
      skipped++;
    }
  }

  logger.info(
    `Step 1 complete. ${dryRun ? "Would create" : "Created"}: ${created}, ${dryRun ? "would backfill" : "Backfilled"}: ${updated}, Skipped: ${skipped}`,
  );

  return { created, updated, skipped, total: COURSE_SEEDS.length };
};
