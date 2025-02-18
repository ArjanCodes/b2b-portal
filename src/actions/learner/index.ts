"use server";

import {
  createLearner,
  deleteLearnerById,
  getLearnerByEmail,
  getLearnerById,
} from "@/lib/crud/learners";
import { getOrganizationById } from "@/lib/crud/organizations";
import { searchSeats } from "@/lib/crud/seats";
import { serverSideFetch } from "@/lib/fetch";
import { parseCsv, parseXlsx } from "@/lib/file-parsers";
import { logger } from "@/lib/logger";
import { ActionError, authActionClient } from "@/lib/safe-action";
import {
  bulkCreateLearnersSchema,
  createLearnerActionSchema,
  deleteLearnerActionSchema,
} from "@/validations/learner";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const categorizeLearnersByCourse = (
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

export const createLearnerAction = authActionClient
  .schema(createLearnerActionSchema)
  .action(async ({ parsedInput, ctx }) => {
    const organization = await getOrganizationById(ctx.user.organizationId);

    if (!organization) {
      throw new ActionError("Organization not found");
    }

    if (!organization.active) {
      throw new ActionError(
        "Your organization is not active yet. Please wait for your account to be approved to take this action.",
      );
    }

    const { learners } = parsedInput;

    // Check for existing learners and filter them out
    const existingLearners = await Promise.all(
      learners.map((learner) => getLearnerByEmail(learner.email)),
    );
    const newLearnerData = learners.filter(
      (_, index) => !existingLearners[index],
    );

    if (newLearnerData.length === 0) {
      throw new ActionError("All learners already exist");
    }

    // Group learners by courseIds
    const learnersByCourse = categorizeLearnersByCourse(newLearnerData);

    // Create new learners
    const newLearners = await Promise.all(
      Object.entries(learnersByCourse).map(async ([courseId, learners]) => {
        if (courseId === "noCourse") {
          return await Promise.all(
            learners.map(async ({ name, email }) => {
              return await createLearner({
                name,
                email,
                organizationId: ctx.user.organizationId,
              });
            }),
          );
        }

        const response = await serverSideFetch(
          `/api/v0/courses/${courseId}/seats`,
          {
            method: "POST",
            body: JSON.stringify(
              learners.map((learner) => ({
                name: learner.name,
                email: learner.email,
              })),
            ),
          },
        );

        if (!response.ok) {
          const { error } = await response.json();
          logger.error(
            `Failed to assign seat for learners in course: ${courseId}`,
          );
          throw new ActionError(
            error || "Failed to assign seat for learners in course",
          );
        }

        return await Promise.all(
          learners.map(async ({ email }) => {
            return await getLearnerByEmail(email);
          }),
        );
      }),
    );

    logger.info(
      `Created learner(s): ${newLearners
        .flat()
        .map((learner) => learner?.email)
        .join(", ")}`,
    );

    revalidatePath(`/dashboard`);

    return { data: newLearners };
  });

export const bulkCreateLearnersAction = authActionClient
  .schema(bulkCreateLearnersSchema)
  .action(async ({ parsedInput: { bulkUpload }, ctx }) => {
    const organization = await getOrganizationById(ctx.user.organizationId);

    if (!organization) {
      throw new ActionError("Organization not found");
    }

    if (!organization.active) {
      throw new ActionError(
        "Your organization is not active yet. Please wait for your account to be approved to take this action.",
      );
    }

    logger.info(`Bulk creating learners`);

    const file = bulkUpload;

    // Check if file is csv or xlsx
    const isCSV = file.type === "text/csv";
    const isXLSX =
      file.type ===
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    let learners: any[] = [];

    if (isCSV) {
      learners = await parseCsv(file, {
        selectedColumns: ["name", "email", "courseIds"],
        delimiter: ",",
      });
    } else if (isXLSX) {
      learners = await parseXlsx(file, {
        selectedColumns: ["name", "email", "courseIds"],
      });
    } else {
      throw new ActionError("File type not supported");
    }

    if (learners.length === 0) {
      throw new ActionError("No learners found in file");
    }

    const existingLearners = await Promise.all(
      learners.map((learner) => getLearnerByEmail(learner.email)),
    );

    const newLearnerData = learners.filter(
      (_, index) => !existingLearners[index],
    );

    if (newLearnerData.length === 0) {
      throw new ActionError("All learners already exist");
    }

    // Group learners by courseIds
    const learnersByCourse = categorizeLearnersByCourse(newLearnerData);

    // Create new learners
    const newLearners = await Promise.all(
      Object.entries(learnersByCourse).map(async ([courseId, learners]) => {
        if (courseId === "noCourse") {
          return await Promise.all(
            learners.map(async ({ name, email }) => {
              return await createLearner({
                name,
                email,
                organizationId: ctx.user.organizationId,
              });
            }),
          );
        }

        const response = await serverSideFetch(
          `/api/v0/courses/${courseId}/seats`,
          {
            method: "POST",
            body: JSON.stringify(
              learners.map((learner) => ({
                name: learner.name,
                email: learner.email,
              })),
            ),
          },
        );

        if (!response.ok) {
          const { error } = await response.json();
          logger.error(
            `Failed to assign seat for learners in course: ${courseId}`,
          );
          throw new ActionError(
            error || "Failed to assign seat for learners in course",
          );
        }

        return await Promise.all(
          learners.map(async ({ email }) => {
            return await getLearnerByEmail(email);
          }),
        );
      }),
    );

    logger.info(
      `Created learner(s): ${newLearners
        .flat()
        .map((learner) => learner?.email)
        .join(", ")}`,
    );

    revalidatePath(`/dashboard`);

    return {
      data: newLearners,
    };
  });

export const deleteLearnerAction = authActionClient
  .schema(deleteLearnerActionSchema)
  .action(async ({ parsedInput: { learnerId }, ctx }) => {
    const organization = await getOrganizationById(ctx.user.organizationId);

    if (!organization) {
      throw new ActionError("Organization not found");
    }

    if (!organization.active) {
      throw new ActionError(
        "Your organization is not active yet. Please wait for your account to be approved to take this action.",
      );
    }

    logger.info(`Deleting learner: ${learnerId}`);
    const learner = await getLearnerById(learnerId);

    if (!learner || learner.organizationId !== ctx.user.organizationId) {
      throw new ActionError("Learner not found");
    }

    const seats = await searchSeats({
      learnerId,
      organizationId: ctx.user.organizationId,
    });

    if (seats.length > 0) {
      throw new ActionError("Cannot delete learner with assigned seats");
    }

    await deleteLearnerById(learnerId);
    logger.info(`Deleted learner: ${learner.email}`);

    revalidatePath("/dashboard");

    return {
      data: learner,
    };
  });
