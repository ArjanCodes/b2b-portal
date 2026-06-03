import { createLearner, getLearnerByEmail } from "@/features/learners/db";
import { serverSideFetch } from "@/lib/helpers/fetch";
import { logger } from "@/lib/helpers/logger";
import { ActionError } from "@/lib/safe-action";
import { createLearnerActionSchema } from "@/features/learners/schema";
import { Learner } from "@prisma/client";
import { z } from "zod";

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
        if (!acc["noCourse"]) {
          acc["noCourse"] = [];
        }

        acc["noCourse"].push({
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
): Promise<(Learner | null)[]> {
  const response = await serverSideFetch(`/api/v0/courses/${courseId}/seats`, {
    method: "POST",
    body: JSON.stringify(
      learners.map((learner) => ({
        name: learner.name,
        email: learner.email,
      })),
    ),
  });

  if (!response.ok) {
    const { error } = await response.json();
    logger.error(`Failed to assign seat for learners in course: ${courseId}`);
    throw new ActionError(
      error || "Failed to assign seat for learners in course",
    );
  }

  // Fetch the created learners
  return await Promise.all(
    learners.map(async ({ email }) => {
      return await getLearnerByEmail(email);
    }),
  );
}

/**
 * Processes learners for a single course, either creating them unassigned
 * or creating them with seat assignments.
 */
export async function processLearnersForCourse(
  courseId: string,
  learners: LearnerInput[],
  organizationId: string,
): Promise<(Learner | null)[]> {
  if (courseId === "noCourse") {
    return await createUnassignedLearners(learners, organizationId);
  }

  return await createLearnersWithSeats(courseId, learners);
}

/**
 * Creates all learners grouped by their assigned courses.
 * Handles both unassigned learners and learners with seat assignments.
 *
 * @returns A flattened array of all created learners
 */
export async function createAllLearners(
  learnersByCourse: Record<string, LearnerInput[]>,
  organizationId: string,
): Promise<(Learner | null)[][]> {
  return await Promise.all(
    Object.entries(learnersByCourse).map(async ([courseId, learners]) => {
      return await processLearnersForCourse(courseId, learners, organizationId);
    }),
  );
}
