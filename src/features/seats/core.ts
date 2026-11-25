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
import { partitionSeats } from "@/features/seats/term";
import { DomainError } from "@/lib/errors";
import { logger } from "@/lib/helpers/logger";

export type SeatAssignmentInput = {
  name: string;
  email: string;
};

export type SeatAssignmentLearner = {
  id: string;
  name: string;
  email: string;
};

export type SeatAssignmentOutcome =
  | { status: "assigned"; seat: SeatWithLearner }
  | {
      status: "failed";
      learner: SeatAssignmentLearner;
      reason: SeatAssignmentFailureReason;
      message: string;
    };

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

function noAvailableSeatsError(courseId: string, organizationId: string) {
  logger.error(
    `No available seats for ${courseId} for organization id ${organizationId}`,
  );
  return new SeatAssignmentError(
    `No available seats for course with ${courseId}`,
    "no_available_seats",
  );
}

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
  const { available: availableSeats, assigned: assignedSeats } =
    partitionSeats(dbSeats);

  if (availableSeats.length <= 0) {
    throw noAvailableSeatsError(courseId, organizationId);
  }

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
    (learner) => !assignedSeats.some((seat) => seat.learnerId === learner.id),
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

  // `outcomes` is never empty here, so `every` cannot pass on an empty batch.
  if (
    outcomes.every(
      (outcome) =>
        outcome.status === "failed" && outcome.reason === "seat_unavailable",
    )
  ) {
    throw noAvailableSeatsError(courseId, organizationId);
  }

  return { outcomes, learners };
}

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

export type ClaimAndGrantResult = "granted" | "seat_taken" | "grant_failed";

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

// Sequential and per learner: one failing grant must not abort a batch whose
// earlier grants already succeeded.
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

  switch (seat.state) {
    case "available":
      throw new SeatUnassignmentError(
        `Seat with id ${seatId} is not assigned`,
        "not_assigned",
      );
    case "expired":
      throw new SeatUnassignmentError(
        `Cannot unassign seat with id ${seatId} because it has expired`,
        "expired",
      );
    case "assigned":
      break;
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
