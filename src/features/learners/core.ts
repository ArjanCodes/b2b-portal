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
  getSeatCoursesByOrganization,
  getSeatsForLearner,
} from "@/features/seats/db";
import { partitionSeats } from "@/features/seats/term";
import { DomainError } from "@/lib/errors";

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

export async function getAvailableCoursesForLearner(
  organizationId: string,
  assignedCourseIds: string[],
) {
  const [allCourses, organizationSeats] = await Promise.all([
    getCourses(),
    getSeatCoursesByOrganization(organizationId),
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

export async function createLearnersWithSeats(
  courseId: string,
  learners: LearnerInput[],
  organizationId: string,
): Promise<{
  learners: (Learner | null)[];
  outcomes: SeatAssignmentOutcome[];
}> {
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

export async function processLearnersForCourse(
  courseId: string,
  learners: LearnerInput[],
  organizationId: string,
): Promise<{
  learners: (Learner | null)[];
  outcomes: SeatAssignmentOutcome[];
}> {
  if (courseId === "noCourse") {
    return {
      learners: await createUnassignedLearners(learners, organizationId),
      outcomes: [],
    };
  }

  return await createLearnersWithSeats(courseId, learners, organizationId);
}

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
