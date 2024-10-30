"use server";

import {
  createLearner,
  deleteLearnerById,
  deleteLearners,
  getLearnerByEmail,
  getLearnerById,
} from "@/lib/crud/learners";
import { parseCsv, parseXlsx } from "@/lib/file-parsers";
import { logger } from "@/lib/logger";
import { ActionError, authActionClient } from "@/lib/safe-action";
import {
  bulkCreateLearnersSchema,
  bulkDeleteLearnersActionSchema,
  createLearnerActionSchema,
  deleteLearnerActionSchema,
} from "@/validations/learner";
import { Learner } from "@prisma/client";
import { revalidatePath } from "next/cache";

export const createLearnerAction = authActionClient
  .schema(createLearnerActionSchema)
  .action(async ({ parsedInput, ctx }) => {
    const { learners } = parsedInput;

    const newLearners: Learner[] = [];
    for (const learner of learners) {
      const { name, email } = learner;

      const existingLearner = await getLearnerByEmail(email);

      if (existingLearner) {
        logger.info(`Learner already exists: ${email}`);
        continue;
      }

      const newLearner = await createLearner({
        name,
        email,
        organizationId: ctx.user.organizationId,
      });

      newLearners.push(newLearner);
    }

    if (newLearners.length === 0) {
      throw new ActionError("All learners already exist");
    }

    logger.info(
      `Created learner(s): ${newLearners.map((learner) => learner.email).join(", ")}`,
    );

    revalidatePath(`/dashboard/learners`);

    return {
      data: newLearners,
    };
  });
export const bulkCreateLearnersAction = authActionClient
  .schema(bulkCreateLearnersSchema)
  .action(async ({ parsedInput: { bulkUpload }, ctx }) => {
    const file = bulkUpload;

    // Check if file is csv or xlsx
    const isCSV = file.type === "text/csv";
    const isXLSX =
      file.type ===
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    let learners: Record<string, string>[] = [];

    if (isCSV) {
      learners = await parseCsv(file, {
        selectedColumns: ["name", "email"],
        delimiter: ",",
      });
    } else if (isXLSX) {
      learners = await parseXlsx(file, {
        selectedColumns: ["name", "email"],
      });
    } else {
      throw new ActionError("File type not supported");
    }

    if (learners.length === 0) {
      throw new ActionError("No learners found in file");
    }

    const newLearners: Learner[] = [];
    for (const learner of learners) {
      const { name, email } = learner;

      const existingLearner = await getLearnerByEmail(email);

      if (existingLearner) {
        logger.info(`Learner already exists: ${email}`);
        continue;
      }

      const newLearner = await createLearner({
        name,
        email,
        organizationId: ctx.user.organizationId,
      });

      newLearners.push(newLearner);
    }

    if (newLearners.length === 0) {
      throw new ActionError("All learners already exist");
    }

    logger.info(
      `Created learner(s): ${newLearners.map((learner) => learner.email).join(", ")}`,
    );

    revalidatePath(`/dashboard/learners`);

    return {
      data: newLearners,
    };
  });

export const deleteLearnerAction = authActionClient
  .schema(deleteLearnerActionSchema)
  .action(async ({ parsedInput: { learnerId } }) => {
    const learner = await getLearnerById(learnerId);

    if (!learner) {
      throw new ActionError("Learner not found");
    }

    await deleteLearnerById(learnerId);
    logger.info(`Deleted learner: ${learner.email}`);

    revalidatePath(`/dashboard/learners`);

    return {
      data: learner,
    };
  });

export const bulkDeleterLearnersAction = authActionClient
  .schema(bulkDeleteLearnersActionSchema)
  .action(async ({ parsedInput: { learnerIds } }) => {
    const learners = await Promise.all(
      learnerIds.map((learnerId) => {
        const learner = getLearnerById(learnerId);
        if (!learner) {
          return null;
        }
        return learner;
      }),
    );

    await deleteLearners({
      id: {
        in: learnerIds,
      },
    });

    logger.info(
      `Deleted learners: ${learners.map((learner) => learner?.email).join(", ")}`,
    );

    revalidatePath(`/dashboard/learners`);

    return {
      data: learners,
    };
  });
