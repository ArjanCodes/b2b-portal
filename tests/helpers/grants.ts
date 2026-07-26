/**
 * Seeding a course that a seat assignment can actually be granted for.
 *
 * Assigning a seat ends in a Kajabi offer grant, and the app finds the offer by
 * reading `metadata.offer_id` off the course's Stripe product. Seeded courses
 * carry a `prod_test_…` id the fake Stripe server knows nothing about, so the
 * product has to be seeded under that exact id, pointing at an offer the fake
 * Kajabi server knows. Without the pair, every grant fails for a reason that
 * has nothing to do with what the spec is testing.
 */

import type { FakeServices } from "../fakes/fake-services";
import {
  type SeedCourseOptions,
  type SeededCourse,
  seedCourse,
} from "./courses";

export type SeededGrantableCourse = SeededCourse & {
  /** Id of the Kajabi offer the course's Stripe product points at. */
  offerId: string;
};

/**
 * Seeds a course (with seats, as `seedCourse` does) plus the fake Kajabi offer
 * and fake Stripe product a grant resolves through.
 *
 * ```ts
 * const { course, seats } = await seedGrantableCourse(fake, {
 *   organizationId: organization.organization.id,
 *   seats: 3,
 * });
 * ```
 */
export async function seedGrantableCourse(
  fake: FakeServices,
  options: SeedCourseOptions = {},
): Promise<SeededGrantableCourse> {
  const seeded = await seedCourse(options);

  const offerId = fake.kajabi.seedOffer();
  fake.stripe.seedProduct({
    id: seeded.course.stripeProductId,
    metadata: { offer_id: offerId },
  });

  return { ...seeded, offerId };
}
