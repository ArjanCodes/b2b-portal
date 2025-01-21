"use server";
import { auth } from "@/lib/authenticator";
import { deleteLearnerById, searchLearners } from "@/lib/crud/learners";
import { getOrganizationById } from "@/lib/crud/organizations";
import { logger } from "@/lib/logger";
import { ActionError, sysAdminActionClient } from "@/lib/safe-action";
import { deleteLearnersSchema } from "@/validations/admin/learners";
import { revalidatePath } from "next/cache";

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
