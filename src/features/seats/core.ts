import type { Course, Learner, Seat } from "@prisma/client";
import { config } from "@/config";
import { getCourseById } from "@/features/courses/db";
import { getLearnerById, upsertLearner } from "@/features/learners/db";
import {
  claimSeatById,
  getSeat,
  getSeatById,
  searchSeats,
  updateSeatById,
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
      case "failed":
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

  const dbSeats = await searchSeats({ organizationId, courseId });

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
        where: {
          email_organizationId: {
            email: learner.email,
            organizationId,
          },
        },
        create: {
          name: learner.name,
          email: learner.email,
          organizationId,
        },
        update: {
          name: learner.name,
        },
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

  const seats = await assignSeats({
    seatsToBeAssigned,
    availableSeats,
    learners,
    course,
  });

  // Return the upserted learner rows alongside the seats so callers that need
  // the created learners (the dashboard learner-create flows) can consume them
  // directly instead of re-querying by email after the fact.
  return { seats, learners };
}

/**
 * Claims and grants seats one learner at a time. The seat is claimed atomically
 * in the DB *before* any external (Kajabi) call, so two concurrent requests can
 * never take the same seat; a failed grant releases the seat it claimed.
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
}) {
  return Promise.all(
    seatsToBeAssigned.map(async (learnerId, index) => {
      const learner = learners.find((learner) => learner.id === learnerId);
      if (!learner) return null;

      // Distinct candidate per learner within this request; the DB guard below
      // arbitrates against *other* concurrent requests.
      const candidate = availableSeats[index];
      if (!candidate) return null;

      // Claim the seat atomically before doing any external work. If a
      // concurrent request already took it, skip this learner rather than
      // over-allocating.
      const claimed = await claimSeatById(candidate.id, learnerId);
      if (!claimed) {
        logger.warning(
          `Seat ${candidate.id} was claimed concurrently; skipping learner ${learner.id}`,
        );
        return null;
      }

      logger.info(
        `Granting Stripe offer for course ${course.id} to learner ${learner.id}`,
      );
      const result = await grantStripeOffer({
        stripeProductId: course.stripeProductId,
        name: learner.name,
        email: learner.email,
      });

      if (!result.success) {
        // Release the seat we claimed so a failed grant doesn't strand it.
        await updateSeatById(candidate.id, {
          learnerId: null,
          assignedAt: null,
        });
        logger.error(
          `Failed to grant Stripe offer for course ${course.id} to learner ${learner.id}; released seat ${candidate.id}`,
        );
        throw new Error(
          `Failed to grant Stripe offer for course ${course.id} to learner ${learner.id}`,
        );
      }

      logger.info(
        `Successfully granted Stripe offer for course ${course.id} to learner ${learner.id}`,
      );

      const seat = await getSeatById(candidate.id, {
        select: {
          id: true,
          learner: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          assignedAt: true,
        },
      });

      logger.info(`Assigned seat ${candidate.id} to learner ${learnerId}`);

      return seat;
    }),
  );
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
  const unassignedSeat = await updateSeatById(
    seat.id,
    {
      learnerId: null,
      assignedAt: null,
    },
    {
      select: {
        id: true,
        learner: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        course: {
          select: {
            id: true,
            name: true,
          },
        },
        assignedAt: true,
        metadata: true,
      },
    },
  );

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
