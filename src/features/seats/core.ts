import type { Course, Learner, Seat } from "@prisma/client";
import { config } from "@/config";
import { getCourseById } from "@/features/courses/db";
import { getLearnerById, upsertLearner } from "@/features/learners/db";
import {
  claimSeatById,
  getSeat,
  getSeatsForCourse,
  getSeatWithLearnerById,
  type SeatWithLearner,
  updateSeatById,
  updateSeatDetailById,
} from "@/features/seats/db";
import {
  grantStripeOffer,
  revokeStripeOffer,
} from "@/features/seats/offer-fulfillment";
import { DomainError } from "@/lib/errors";
import { logger } from "@/lib/helpers/logger";

export type SeatAssignmentInput = {
  name: string;
  email: string;
};

/** The learner an outcome is about, as much of it as a caller needs to report. */
export type SeatAssignmentLearner = {
  id: string;
  name: string;
  email: string;
};

/**
 * What became of one learner in a batch. A batch fans out into one external
 * grant per learner, and a third party failing for one of them says nothing
 * about the others, so the result is reported per learner instead of collapsing
 * into a single verdict: an `assigned` outcome always corresponds to a claimed
 * seat and a granted offer, a `failed` one to a learner left without either.
 */
export type SeatAssignmentOutcome =
  | { status: "assigned"; seat: SeatWithLearner }
  | {
      status: "failed";
      learner: SeatAssignmentLearner;
      reason: "seat_unavailable" | "grant_failed";
      message: string;
    };

/**
 * Raised when seat assignment fails for an expected business reason. Extends
 * `DomainError` so server actions surface the message to the user automatically.
 * It also exposes the HTTP `status` its `reason` maps to, so the public API's
 * central `onError` can render it without a per-handler try/catch — the
 * reason→status decision lives here next to the reasons it describes.
 */
export class SeatAssignmentError extends DomainError {
  constructor(
    message: string,
    public readonly reason:
      | "course_not_found"
      | "no_available_seats"
      | "all_already_assigned"
      | "not_enough_seats",
  ) {
    super(message);
  }

  get status() {
    return this.reason === "course_not_found" ? 404 : 400;
  }
}

/**
 * Raised when seat unassignment fails for an expected business reason. See
 * `SeatAssignmentError` for the dual-surface rationale.
 */
export class SeatUnassignmentError extends DomainError {
  constructor(
    message: string,
    public readonly reason:
      | "course_not_found"
      | "seat_not_found"
      | "not_assigned"
      | "grace_period_expired"
      | "learner_not_found"
      | "failed",
  ) {
    super(message);
  }

  get status() {
    switch (this.reason) {
      case "course_not_found":
      case "seat_not_found":
      case "learner_not_found":
        return 404;
      case "not_assigned":
      case "grace_period_expired":
        return 400;
      default:
        return 500;
    }
  }
}

/**
 * Orchestrates assigning seats in a course to a batch of learners:
 * get-or-create the learners, validate availability, then claim and grant each
 * seat. Shared by the public API handler and the dashboard server actions so the
 * logic lives in exactly one place.
 */
export async function assignSeatsToCourse({
  organizationId,
  courseId,
  learners: input,
}: {
  organizationId: string;
  courseId: string;
  learners: SeatAssignmentInput[];
}) {
  const course = await getCourseById(courseId);

  if (!course) {
    throw new SeatAssignmentError(
      `Course with id ${courseId} not found`,
      "course_not_found",
    );
  }

  const dbSeats = await getSeatsForCourse(organizationId, courseId);

  const availableSeats = dbSeats.filter(
    (seat) => !seat.learnerId && !seat.assignedAt,
  );

  if (availableSeats.length <= 0) {
    logger.error(
      `No available seats for ${courseId} for organization id ${organizationId}`,
    );
    throw new SeatAssignmentError(
      `No available seats for course with ${courseId}`,
      "no_available_seats",
    );
  }

  // Get or create learners using upsert for better performance
  const learners = await Promise.all(
    input.map((learner) =>
      upsertLearner({
        name: learner.name,
        email: learner.email,
        organizationId,
      }),
    ),
  );

  // Skip learners that already hold a seat in this course
  const seatsToBeAssigned = learners
    .filter((learner) => !dbSeats.some((seat) => seat.learnerId === learner.id))
    .map((learner) => learner.id);

  if (seatsToBeAssigned.length <= 0) {
    logger.error(`All seats are already assigned for ${courseId}`);
    throw new SeatAssignmentError(
      "All seats are already assigned",
      "all_already_assigned",
    );
  }

  if (seatsToBeAssigned.length > availableSeats.length) {
    logger.error(
      `Not enough available seats for ${courseId} for organization id ${organizationId}`,
    );
    throw new SeatAssignmentError(
      "Not enough available seats",
      "not_enough_seats",
    );
  }

  const outcomes = await assignSeats({
    seatsToBeAssigned,
    availableSeats,
    learners,
    course,
  });

  // Losing every claim is the availability check catching up with reality: the
  // seats were free when they were read and taken by the time they were
  // claimed. Reported like the up-front check so callers keep one error path
  // for "there was nothing to hand out".
  if (
    outcomes.length > 0 &&
    outcomes.every(
      (outcome) =>
        outcome.status === "failed" && outcome.reason === "seat_unavailable",
    )
  ) {
    throw new SeatAssignmentError(
      `No available seats for course with ${courseId}`,
      "no_available_seats",
    );
  }

  // Return the upserted learner rows alongside the outcomes so callers that
  // need the created learners (the dashboard learner-create flows) can consume
  // them directly instead of re-querying by email after the fact.
  return { outcomes, learners };
}

function failedOutcome(
  learner: Learner,
  reason: "seat_unavailable" | "grant_failed",
  message: string,
): SeatAssignmentOutcome {
  return {
    status: "failed",
    learner: { id: learner.id, name: learner.name, email: learner.email },
    reason,
    message,
  };
}

/**
 * Takes candidate seats until one is claimed atomically for the learner, so a
 * seat lost to a concurrent request costs this learner another candidate rather
 * than their assignment. Returns the claimed seat id, or `null` once the
 * candidates run out. Consumed candidates are removed, so no two learners in a
 * batch ever go for the same seat.
 */
async function claimNextSeat(
  candidates: string[],
  learnerId: string,
): Promise<string | null> {
  while (candidates.length > 0) {
    const seatId = candidates.shift();

    if (!seatId) {
      return null;
    }

    if (await claimSeatById(seatId, learnerId)) {
      return seatId;
    }

    logger.warning(
      `Seat ${seatId} was claimed concurrently; trying another seat for learner ${learnerId}`,
    );
  }

  return null;
}

/**
 * Claims and grants seats one learner at a time, reporting what became of each
 * one. The seat is claimed atomically in the DB *before* any external (Kajabi)
 * call, so two concurrent requests can never take the same seat, and a failed
 * grant releases the seat it claimed.
 *
 * Deliberately sequential and per-learner: the learners are independent, so one
 * failing grant must not abort the batch and leave the ones that already
 * succeeded contradicting the reported result.
 */
export async function assignSeats({
  seatsToBeAssigned,
  availableSeats,
  learners,
  course,
}: {
  seatsToBeAssigned: string[];
  availableSeats: Seat[];
  learners: Learner[];
  course: Course;
}): Promise<SeatAssignmentOutcome[]> {
  const candidates = availableSeats.map((seat) => seat.id);
  const outcomes: SeatAssignmentOutcome[] = [];

  for (const learnerId of seatsToBeAssigned) {
    const learner = learners.find((learner) => learner.id === learnerId);

    if (!learner) {
      continue;
    }

    const seatId = await claimNextSeat(candidates, learnerId);

    if (!seatId) {
      logger.warning(
        `No free seat left for learner ${learnerId} in course ${course.id}`,
      );
      outcomes.push(
        failedOutcome(
          learner,
          "seat_unavailable",
          "No seat was available for this learner",
        ),
      );
      continue;
    }

    logger.info(
      `Granting Stripe offer for course ${course.id} to learner ${learner.id}`,
    );

    // Every way the grant can fail is this learner's failure alone, an
    // exception included, so it is turned into an unsuccessful result here.
    const result = await grantStripeOffer({
      stripeProductId: course.stripeProductId,
      name: learner.name,
      email: learner.email,
    }).catch((error) => {
      logger.error(
        `Error granting Stripe offer for course ${course.id} to learner ${learner.id}: ${error}`,
      );
      return { success: false };
    });

    if (!result.success) {
      // Release the seat we claimed so a failed grant doesn't strand it.
      await updateSeatById(seatId, { learnerId: null, assignedAt: null });
      logger.error(
        `Failed to grant Stripe offer for course ${course.id} to learner ${learner.id}; released seat ${seatId}`,
      );
      outcomes.push(
        failedOutcome(
          learner,
          "grant_failed",
          `Failed to grant access to ${course.name} for ${learner.email}`,
        ),
      );
      continue;
    }

    logger.info(
      `Successfully granted Stripe offer for course ${course.id} to learner ${learner.id}`,
    );

    const seat = await getSeatWithLearnerById(seatId);

    if (!seat) {
      logger.error(`Seat ${seatId} disappeared after it was claimed`);
      outcomes.push(
        failedOutcome(
          learner,
          "seat_unavailable",
          "The claimed seat is no longer available",
        ),
      );
      continue;
    }

    logger.info(`Assigned seat ${seatId} to learner ${learnerId}`);

    outcomes.push({ status: "assigned", seat });
  }

  return outcomes;
}

/**
 * Unassigns a learner's seat within its grace period: validates the seat, revokes
 * the Kajabi grant, then frees the seat. Shared by the public API handler and the
 * dashboard server action so the grace-period and revoke logic lives once.
 */
export async function unassignSeat({
  organizationId,
  courseId,
  seatId,
}: {
  organizationId: string;
  courseId: string;
  seatId: string;
}) {
  const course = await getCourseById(courseId);

  if (!course) {
    throw new SeatUnassignmentError(
      `Course with id ${courseId} not found`,
      "course_not_found",
    );
  }

  const seat = await getSeat({ id: seatId, courseId, organizationId });

  if (!seat) {
    throw new SeatUnassignmentError(
      `Seat with id ${seatId} not found`,
      "seat_not_found",
    );
  }

  if (!seat.assignedAt || !seat.learnerId) {
    throw new SeatUnassignmentError(
      `Seat with id ${seatId} is not assigned`,
      "not_assigned",
    );
  }

  if (
    seat.assignedAt.getTime() + config.seats.gracePeriodHours * 60 * 60 * 1000 <
    Date.now()
  ) {
    throw new SeatUnassignmentError(
      `Cannot unassign seat with id ${seatId} after 24 hours`,
      "grace_period_expired",
    );
  }

  const learner = await getLearnerById(seat.learnerId);

  if (!learner) {
    throw new SeatUnassignmentError(
      `Learner with id ${seat.learnerId} not found`,
      "learner_not_found",
    );
  }

  logger.info(`Revoking seat for ${seat.id} in Kajabi`);
  await revokeStripeOffer({
    stripeProductId: course.stripeProductId,
    email: learner.email,
  });
  logger.info(`Seat for ${learner.email} revoked in Kajabi`);

  logger.info(`Unassigning seat for ${seat.id}`);
  const unassignedSeat = await updateSeatDetailById(seat.id, {
    learnerId: null,
    assignedAt: null,
  });

  if (!unassignedSeat) {
    logger.error("Failed to unassign seat", {
      seatId: seat.id,
      organizationId,
    });
    throw new SeatUnassignmentError(
      "An unexpected error occurred. Failed to unassign seat",
      "failed",
    );
  }

  logger.info(`Seat unassigned for ${seat.id}`);

  return unassignedSeat;
}
