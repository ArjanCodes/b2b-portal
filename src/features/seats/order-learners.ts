import { getCourseById } from "@/features/courses/db";
import { getOrganizationLearnersByIds } from "@/features/learners/db";
import {
  claimSeatById,
  createInvoiceSeatAssignment,
  getInvoiceSeatAssignment,
  getInvoiceSeatsForCourse,
  getSeatById,
  getSeatsForCourse,
} from "@/features/seats/db";
import { grantStripeOffer } from "@/features/seats/offer-fulfillment";
import { partitionSeats } from "@/features/seats/term";
import { DomainError } from "@/lib/errors";
import { logger } from "@/lib/helpers/logger";

type InvoiceKey = { organizationId: string; stripeInvoiceId: string };

/**
 * Refuses learners an order can't assign its seats to: more than its seats,
 * ones not in the organization, and ones who already hold a seat for the
 * course.
 */
export async function checkOrderLearners({
  organizationId,
  courseId,
  learnerIds,
  quantity,
}: {
  organizationId: string;
  courseId: string;
  learnerIds: string[];
  quantity: number;
}) {
  if (learnerIds.length === 0) {
    return;
  }

  if (learnerIds.length > quantity) {
    throw new DomainError(
      `${learnerIds.length} learners given for ${quantity} seats`,
    );
  }

  const found = new Set(
    (await getOrganizationLearnersByIds(organizationId, learnerIds)).map(
      (learner) => learner.id,
    ),
  );
  const unknown = learnerIds.filter((id) => !found.has(id));
  if (unknown.length > 0) {
    throw new DomainError(`Unknown learners: ${unknown.join(", ")}`);
  }

  const { assigned } = partitionSeats(
    await getSeatsForCourse(organizationId, courseId),
  );
  const seated = learnerIds.filter((id) =>
    assigned.some((seat) => seat.learnerId === id),
  );
  if (seated.length > 0) {
    throw new DomainError(
      `Learners already holding a seat for this course: ${seated.join(", ")}`,
    );
  }
}

/** Remembers the learners to assign once the invoice's seats exist. */
export async function recordOrderLearners(
  key: InvoiceKey & { courseId: string; learnerIds: string[] },
) {
  if (key.learnerIds.length === 0) {
    return;
  }

  await createInvoiceSeatAssignment(key);
}

/**
 * Assigns the invoice's seats to the learners its order named, and grants
 * them the course. Throws when a grant fails, so Stripe redelivers and the
 * next delivery grants it again.
 *
 * The i-th learner always pairs with the i-th seat, so every delivery claims
 * the same seat for a learner and nobody gets two. A seat its learner already
 * holds is granted again rather than skipped: Kajabi keeps one grant per
 * offer, and the delivery whose grant failed may not be the one Stripe stops
 * at. A failed grant keeps the seat claimed for the same reason.
 */
export async function assignOrderLearners(key: InvoiceKey) {
  const pending = await getInvoiceSeatAssignment(key);
  if (!pending) {
    return;
  }

  const course = await getCourseById(pending.courseId);
  if (!course) {
    throw new DomainError(`Course ${pending.courseId} not found`);
  }

  const [seats, learners] = await Promise.all([
    getInvoiceSeatsForCourse(key, course.id),
    getOrganizationLearnersByIds(key.organizationId, pending.learnerIds),
  ]);
  const learnersById = new Map(
    learners.map((learner) => [learner.id, learner]),
  );

  let failed = 0;

  for (const [index, learnerId] of pending.learnerIds.entries()) {
    const learner = learnersById.get(learnerId);
    const seat = seats[index];

    if (!learner || !seat) {
      logger.warning(
        `Invoice ${key.stripeInvoiceId} has no ${learner ? "seat" : "learner"} for learner ${learnerId}; not assigned`,
      );
      continue;
    }

    if (
      seat.learnerId !== learner.id &&
      !(await claimSeatById(seat.id, learner.id)) &&
      (await getSeatById(seat.id))?.learnerId !== learner.id
    ) {
      logger.warning(
        `Seat ${seat.id} of invoice ${key.stripeInvoiceId} went to another learner; learner ${learner.id} not assigned`,
      );
      continue;
    }

    const { success } = await grantStripeOffer({
      stripeProductId: course.stripeProductId,
      name: learner.name,
      email: learner.email,
    }).catch((error: unknown) => {
      logger.error(
        `Error granting course ${course.id} to learner ${learner.id}: ${error}`,
      );
      return { success: false };
    });

    if (success) {
      logger.info(`Assigned seat ${seat.id} to learner ${learner.id}`);
    } else {
      failed++;
    }
  }

  if (failed > 0) {
    throw new DomainError(
      `Could not grant course ${course.id} to ${failed} learners of invoice ${key.stripeInvoiceId}`,
    );
  }
}
