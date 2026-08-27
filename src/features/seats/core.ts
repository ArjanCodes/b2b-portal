import type { Course, Learner, Seat } from "@prisma/client";
import { config } from "@/config";
import { getCourseById } from "@/features/courses/db";
import { getLearnerById, upsertLearner } from "@/features/learners/db";
import {
  claimSeatById,
  getSeat,
  getSeatsForCourse,
  getSeatWithLearnerById,
  releasedSeatData,
  type SeatWithLearner,
  updateSeatById,
  updateSeatDetailById,
} from "@/features/seats/db";
import {
  grantStripeOffer,
  revokeStripeOffer,
} from "@/features/seats/offer-fulfillment";
import type { SeatAssignmentFailureReason } from "@/features/seats/schema";
import { isSeatExpired } from "@/features/seats/term";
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
      reason: SeatAssignmentFailureReason;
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
      | "expired"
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
      case "expired":
      case "grace_period_expired":
        return 400;
      default:
        return 500;
    }
  }
}

/**
 * The single "there was nothing to hand out" failure: raised when the up-front
 * read finds no free seat, and again when every claim in a batch is lost to a
 * concurrent request (the availability check catching up with reality).
 */
function noAvailableSeatsError(courseId: string, organizationId: string) {
  logger.error(
    `No available seats for ${courseId} for organization id ${organizationId}`,
  );
  return new SeatAssignmentError(
    `No available seats for course with ${courseId}`,
    "no_available_seats",
  );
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
    throw noAvailableSeatsError(courseId, organizationId);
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

  const learnersToAssign = learners.filter(
    (learner) =>
      !dbSeats.some(
        (seat) => seat.learnerId === learner.id && !isSeatExpired(seat),
      ),
  );

  if (learnersToAssign.length <= 0) {
    logger.error(`All seats are already assigned for ${courseId}`);
    throw new SeatAssignmentError(
      "All seats are already assigned",
      "all_already_assigned",
    );
  }

  if (learnersToAssign.length > availableSeats.length) {
    logger.error(
      `Not enough available seats for ${courseId} for organization id ${organizationId}`,
    );
    throw new SeatAssignmentError(
      "Not enough available seats",
      "not_enough_seats",
    );
  }

  const outcomes = await assignSeats({
    learners: learnersToAssign,
    availableSeats,
    course,
  });

  // The seats were free when they were read and taken by the time they were
  // claimed. `outcomes` is never empty here (one per learner in
  // `learnersToAssign`, which was checked above), so an empty batch cannot
  // satisfy this `every`.
  if (
    outcomes.every(
      (outcome) =>
        outcome.status === "failed" && outcome.reason === "seat_unavailable",
    )
  ) {
    throw noAvailableSeatsError(courseId, organizationId);
  }

  // Return the upserted learner rows alongside the outcomes so callers that
  // need the created learners (the dashboard learner-create flows) can consume
  // them directly instead of re-querying by email after the fact.
  return { outcomes, learners };
}

/** Projects a learner row down to the slice of it an outcome reports. */
function toAssignmentLearner(learner: Learner): SeatAssignmentLearner {
  return { id: learner.id, name: learner.name, email: learner.email };
}

function failedOutcome(
  learner: Learner,
  reason: SeatAssignmentFailureReason,
  message: string,
): SeatAssignmentOutcome {
  return {
    status: "failed",
    learner: toAssignmentLearner(learner),
    reason,
    message,
  };
}

/** What became of one claim-then-grant attempt on a specific seat. */
export type ClaimAndGrantResult = "granted" | "seat_taken" | "grant_failed";

/**
 * The claim-then-grant step every assignment surface goes through: claim the
 * seat atomically in the DB *before* any external (Kajabi) call, so two
 * concurrent requests can never take the same seat, then grant the offer. A
 * grant can fail by returning `success: false` *or* by throwing (an unreachable
 * Kajabi, a rejected token request, a missing Stripe product); both release the
 * seat claimed here, or a transient outage would strand a paid seat on a
 * learner who never got access.
 */
export async function claimAndGrantSeat({
  seatId,
  learner,
  course,
}: {
  seatId: string;
  learner: SeatAssignmentLearner;
  course: Course;
}): Promise<ClaimAndGrantResult> {
  if (!(await claimSeatById(seatId, learner.id))) {
    return "seat_taken";
  }

  logger.info(
    `Granting Stripe offer for course ${course.id} to learner ${learner.id}`,
  );

  const result = await grantStripeOffer({
    stripeProductId: course.stripeProductId,
    name: learner.name,
    email: learner.email,
  }).catch((error: unknown) => {
    logger.error(
      `Error granting Stripe offer for course ${course.id} to learner ${learner.id}: ${error}`,
    );
    return { success: false };
  });

  if (!result.success) {
    // Release the seat we claimed so a failed grant doesn't strand it.
    await updateSeatById(seatId, releasedSeatData);
    logger.error(
      `Failed to grant Stripe offer for course ${course.id} to learner ${learner.id}; released seat ${seatId}`,
    );
    return "grant_failed";
  }

  logger.info(
    `Successfully granted Stripe offer for course ${course.id} to learner ${learner.id}`,
  );

  return "granted";
}

/**
 * Takes candidate seats until one is claimed and granted for the learner, so a
 * seat lost to a concurrent request costs this learner another candidate rather
 * than their assignment. Consumed candidates are removed, even when the grant
 * on a claimed seat fails, so no two learners in a batch ever go for the same
 * seat. Always reports an outcome.
 */
async function assignSeatFromCandidates(
  candidates: string[],
  learner: Learner,
  course: Course,
): Promise<SeatAssignmentOutcome> {
  while (candidates.length > 0) {
    const seatId = candidates.shift();

    if (!seatId) {
      break;
    }

    const result = await claimAndGrantSeat({ seatId, learner, course });

    if (result === "seat_taken") {
      logger.warning(
        `Seat ${seatId} was claimed concurrently; trying another seat for learner ${learner.id}`,
      );
      continue;
    }

    if (result === "grant_failed") {
      return failedOutcome(
        learner,
        "grant_failed",
        `Failed to grant access to ${course.name} for ${learner.email}`,
      );
    }

    const seat = await getSeatWithLearnerById(seatId);

    if (!seat) {
      logger.error(`Seat ${seatId} disappeared after it was claimed`);
      return failedOutcome(
        learner,
        "seat_unavailable",
        "The claimed seat is no longer available",
      );
    }

    logger.info(`Assigned seat ${seatId} to learner ${learner.id}`);

    return { status: "assigned", seat };
  }

  logger.warning(
    `No free seat left for learner ${learner.id} in course ${course.id}`,
  );

  return failedOutcome(
    learner,
    "seat_unavailable",
    "No seat was available for this learner",
  );
}

/**
 * Claims and grants seats one learner at a time via `claimAndGrantSeat`,
 * reporting what became of each one: exactly one outcome per learner, in input
 * order.
 *
 * Deliberately sequential and per-learner: the learners are independent, so one
 * failing grant must not abort the batch and leave the ones that already
 * succeeded contradicting the reported result.
 */
export async function assignSeats({
  learners,
  availableSeats,
  course,
}: {
  learners: Learner[];
  availableSeats: Seat[];
  course: Course;
}): Promise<SeatAssignmentOutcome[]> {
  const candidates = availableSeats.map((seat) => seat.id);
  const outcomes: SeatAssignmentOutcome[] = [];

  for (const learner of learners) {
    outcomes.push(await assignSeatFromCandidates(candidates, learner, course));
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

  if (isSeatExpired(seat)) {
    throw new SeatUnassignmentError(
      `Cannot unassign seat with id ${seatId} because it has expired`,
      "expired",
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
  const unassignedSeat = await updateSeatDetailById(seat.id, releasedSeatData);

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
