"use server";

import { updateUserById } from "@/lib/crud/users";
import { logger } from "@/lib/logger";
import { authActionClient } from "@/lib/safe-action";
import {
  completeOnboardingSchema,
  restartOnboardingSchema,
} from "@/validations/onboarding";
import { revalidatePath } from "next/cache";

export const restartOnboardingAction = authActionClient
  .schema(restartOnboardingSchema)
  .action(async ({ ctx, parsedInput }) => {
    const { user } = ctx;

    if (!user.isOnboardingEnabled) {
      return { success: false };
    }
    // Remove completed onboarding tour from input
    const { tourName } = parsedInput;

    if (!user.completedOnboardingTours.includes(tourName)) {
      return { success: false };
    }

    await updateUserById(user.id, {
      completedOnboardingTours: {
        set: user.completedOnboardingTours.filter((tour) => tour !== tourName),
      },
    });

    logger.info(`User ${user.id} restarted onboarding`);

    revalidatePath("/dashboard");

    return { success: true };
  });

export const completeOnboardingAction = authActionClient
  .schema(completeOnboardingSchema)
  .action(async ({ parsedInput, ctx }) => {
    const { user } = ctx;

    if (!user.isOnboardingEnabled) {
      return { success: false };
    }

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
