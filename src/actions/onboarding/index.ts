"use server";

import { updateUserById } from "@/lib/crud/users";
import { logger } from "@/lib/logger";
import { authActionClient } from "@/lib/safe-action";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const completeOnboardingSchema = z.object({
  tourName: z.string(),
});

export const completeOnboardingAction = authActionClient
  .schema(completeOnboardingSchema)
  .action(async ({ parsedInput, ctx }) => {
    const { user } = ctx;

    const { tourName } = parsedInput;

    await updateUserById(user.id, {
      completedOnboardingTours: {
        push: tourName,
      },
    });

    logger.info(`User ${user.id} completed onboarding tour ${tourName}`);

    revalidatePath("/dashboard");

    return { success: true };
  });
