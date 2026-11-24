import type { Learner } from "@prisma/client";
import type { z } from "zod";
import { config } from "@/config";
import { getCourses } from "@/features/courses/db";
import {
  createLearner,
  type getLearnersWithSeats,
  type getLearnerWithAssignedSeats,
} from "@/features/learners/db";
import type { createLearnerActionSchema } from "@/features/learners/schema";
import {
  assignSeatsToCourse,
  type SeatAssignmentOutcome,
  unassignSeat,
} from "@/features/seats/core";
import {
  getSeatsByOrganization,
  getSeatsForLearner,
} from "@/features/seats/db";
import { partitionSeats } from "@/features/seats/term";
import { DomainError } from "@/lib/errors";

/**
 * Categorizes learners by their associated course IDs.
 * Learners without any course IDs are grouped under the "noCourse" key.
 *
 * @param learners - Array of learners with optional courseIds
 * @returns An object mapping course IDs to arrays of learners
 */

export const categorizeLearnersByCourse = (
  learners: z.infer<typeof createLearnerActionSchema>["learners"],
) => {
  return learners.reduce(
    (acc, learner) => {
      if (!learner.courseIds.length) {
        if (!acc.noCourse) {
          acc.noCourse = [];
        }

        acc.noCourse.push({
          email: learner.email,
          name: learner.name,
        });
        return acc;
      }

      learner.courseIds.forEach((courseId) => {
        if (!acc[courseId]) {
          acc[courseId] = [];
        }

        acc[courseId].push({
          email: learner.email,
          name: learner.name,
        });
      });

      return acc;
    },
    {} as Record<
      string,
      {
        email: string;
        name: string;
      }[]
    >,
  );
};

/**
 * Returns the courses a learner can still be assigned to within their
 * organization: courses that have at least one unassigned seat and that the
 * learner does not already hold a seat in.
 *
 * @param organizationId - The organization to scope available seats to
 * @param assignedCourseIds - Course IDs the learner is already seated in
 */
export async function getAvailableCoursesForLearner(
  organizationId: string,
  assignedCourseIds: string[],
) {
  const [allCourses, organizationSeats] = await Promise.all([
    getCourses(),
    getSeatsByOrganization(organizationId),
  ]);
  const { available } = partitionSeats(organizationSeats);

  return allCourses
    .map((course) => {
      const availableSeats = available.filter(
        (seat) => seat.courseId === course.id,
      ).length;

      return {
        id: course.id,
        name: course.name,
        availableSeats,
        learnerAlreadyHasSeat: assignedCourseIds.includes(course.id),
      };
    })
    .filter((course) => course.availableSeats > 0);
}

type LearnerWithSeats = Awaited<
  ReturnType<typeof getLearnersWithSeats>
>[number];

type LearnerDetailSeats = NonNullable<
  Awaited<ReturnType<typeof getLearnerWithAssignedSeats>>
>["seats"];

/**
 * Shapes learners (with their seats) into the rows consumed by the learners
 * table: a flat record per learner with the names of their assigned courses.
 */
export function toLearnerTableRows(learners: LearnerWithSeats[]) {
  return learners.map((learner) => ({
    id: learner.id,
    name: learner.name,
    email: learner.email,
    createdAt: learner.createdAt,
    courses: partitionSeats(learner.seats).assigned.map(
      (seat) => seat.course.name,
    ),
  }));
}

export function toLearnerSeatSummary(seats: LearnerDetailSeats) {
  const { assigned } = partitionSeats(seats);

  const currentSeats = seats
    .filter((seat) => seat.state !== "available")
    .map((seat) => ({
      id: seat.id,
      course: {
        id: seat.course.id,
        name: seat.course.name,
      },
      assignedAt:
        seat.state === "assigned"
          ? seat.assignedAt
          : (seat.assignedAt ?? seat.expiresAt),
      durationDays: seat.durationDays,
      expiresAt: seat.expiresAt,
    }));

  return {
    activeCourseIds: assigned.map((seat) => seat.course.id),
    currentSeats,
    hasAssignedSeats: assigned.length > 0,
  };
}

type LearnerInput = {
  name: string;
  email: string;
};

/**
 * Creates learners without assigning them to any course.
 * These are standalone learners in the organization.
 */
export async function createUnassignedLearners(
  learners: LearnerInput[],
  organizationId: string,
): Promise<(Learner | null)[]> {
  return await Promise.all(
    learners.map(async ({ name, email }) => {
      return await createLearner({
        name,
        email,
        organizationId,
      });
    }),
  );
}

/**
 * Creates learners and assigns them seats in a specific course.
 * Uses the API endpoint to handle both learner creation and seat assignment.
 */
export async function createLearnersWithSeats(
  courseId: string,
  learners: LearnerInput[],
  organizationId: string,
): Promise<{
  learners: (Learner | null)[];
  outcomes: SeatAssignmentOutcome[];
}> {
  // `assignSeatsToCourse` upserts the learners as part of its work and returns
  // those rows, so consume them directly rather than re-querying by email. The
  // outcomes travel along so callers can tell which learners were created but
  // left without a seat when their grant failed.
  const { learners: createdLearners, outcomes } = await assignSeatsToCourse({
    organizationId,
    courseId,
    learners: learners.map((learner) => ({
      name: learner.name,
      email: learner.email,
    })),
  });

  return { learners: createdLearners, outcomes };
}

/**
 * Frees every seat assigned to a learner so the learner can be safely deleted
 * without stranding a paid-for, still-enrolled seat. Each assigned seat must
 * still be within its unassignment grace period; if any is past it, the deletion
 * is refused before any side effects run. Otherwise each seat is unassigned via
 * `unassignSeat`, which revokes the Kajabi grant and clears `learnerId` +
 * `assignedAt`, returning the seat to the available pool.
 *
 * An expired seat is consumed history: it neither blocks the deletion nor
 * gets unassigned or revoked, so it's excluded up front.
 *
 * Surface-agnostic: raises `DomainError` on a grace-period violation; callers
 * translate it to a user-facing message.
 */
export async function releaseSeatsForLearnerDeletion(
  learnerId: string,
  organizationId: string,
) {
  const { assigned: seats } = partitionSeats(
    await getSeatsForLearner(organizationId, learnerId),
  );

  const graceMs = config.seats.gracePeriodHours * 60 * 60 * 1000;
  const hasSeatPastGrace = seats.some(
    (seat) => seat.assignedAt.getTime() + graceMs < Date.now(),
  );

  if (hasSeatPastGrace) {
    throw new DomainError(
      "Cannot delete learner: one or more of their seats can no longer be undone.",
    );
  }

  for (const seat of seats) {
    await unassignSeat({
      organizationId,
      courseId: seat.courseId,
      seatId: seat.id,
    });
  }
}

/**
 * Processes learners for a single course, either creating them unassigned
 * or creating them with seat assignments.
 */
export async function processLearnersForCourse(
  courseId: string,
  learners: LearnerInput[],
  organizationId: string,
): Promise<{
  learners: (Learner | null)[];
  outcomes: SeatAssignmentOutcome[];
}> {
  if (courseId === "noCourse") {
    // No seats are involved, so there are no assignment outcomes to report.
    return {
      learners: await createUnassignedLearners(learners, organizationId),
      outcomes: [],
    };
  }

  return await createLearnersWithSeats(courseId, learners, organizationId);
}

/**
 * Creates all learners grouped by their assigned courses.
 * Handles both unassigned learners and learners with seat assignments.
 *
 * @returns The created learners per course, plus every seat assignment outcome
 * across the courses, so callers can report the learners whose grant failed
 * instead of presenting the whole batch as created.
 */
export async function createAllLearners(
  learnersByCourse: Record<string, LearnerInput[]>,
  organizationId: string,
): Promise<{
  learners: (Learner | null)[][];
  outcomes: SeatAssignmentOutcome[];
}> {
  const results = await Promise.all(
    Object.entries(learnersByCourse).map(async ([courseId, learners]) => {
      return await processLearnersForCourse(courseId, learners, organizationId);
    }),
  );

  return {
    learners: results.map((result) => result.learners),
    outcomes: results.flatMap((result) => result.outcomes),
  };
}
