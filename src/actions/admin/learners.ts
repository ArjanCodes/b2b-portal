"use server";
import { auth } from "@/lib/authenticator";
import {
  createLearner,
  deleteLearnerById,
  searchLearners,
} from "@/lib/crud/learners";
import { getOrganizationById } from "@/lib/crud/organizations";
import { logger } from "@/lib/logger";
import { ActionError, sysAdminActionClient } from "@/lib/safe-action";
import {
  createLearnerSchema,
  deleteLearnersSchema,
} from "@/validations/admin/learners";
import { revalidatePath } from "next/cache";

export const createLearnerAction = sysAdminActionClient
  .schema(createLearnerSchema)
  .action(async ({ parsedInput }) => {
    const { email, name, organizationId } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    const existingLearners = await searchLearners({
      email,
    });

    if (existingLearners.length > 0) {
      logger.error(`Learner already exists for ${email}`);
      throw new ActionError("A learner with this email already exists.");
    }

    const learner = await createLearner({
      email,
      name,
      organizationId,
    });

    logger.info(`Learner created ${learner.id}`);

    revalidatePath("/dashboard/learners");

    return { learner };
  });

export const deleteLearnerAction = sysAdminActionClient
  .schema(deleteLearnersSchema)
  .action(async ({ parsedInput }) => {
    const { organizationId, email } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    const existingLearners = await searchLearners(
      {
        email,
        organizationId,
      },
      { take: 1 },
    );

    if (existingLearners.length === 0) {
      logger.error(`Learner not found for ${email}`);
      throw new ActionError("Learner not found");
    }

    if (existingLearners.length > 0) {
      logger.info(`Deleting learner ${existingLearners[0].id}`);
      const learnerId = existingLearners[0].id;

      // Invalidate all user sessions
      await auth.invalidateUserSessions(learnerId);
      // Delete user
      const deletedLearner = await deleteLearnerById(learnerId);

      logger.info(`Learner deleted ${learnerId}`);

      revalidatePath("/dashboard");

      return { user: deletedLearner };
    }

    revalidatePath("/dashboard");
    return {};
  });
