"use server";

import { updateUserById } from "@/features/auth/db";
import {
    completeOnboardingSchema,
    onboardingSettingsSchema,
    restartOnboardingSchema,
} from "@/features/onboarding/schema";
import { getCurrentSession } from "@/lib/auth/session";
import { logger } from "@/lib/helpers/logger";
import { ActionError, authActionClient } from "@/lib/safe-action";
import type { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";

export const restartOnboardingAction = authActionClient
  .inputSchema(restartOnboardingSchema)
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
  .inputSchema(completeOnboardingSchema)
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

// --- settings (was actions/onboarding/update-settings.ts) ---

export const updateOnboardingSettingsAction = authActionClient
  .inputSchema(onboardingSettingsSchema)
  .action(
    async ({
      parsedInput: { isOnboardingEnabled, completedOnboardingTours },
    }) => {
      const authed = await getCurrentSession();
      if (!authed) {
        throw new ActionError("Unauthorized");
      }

      const { user } = authed;

      const data: Prisma.XOR<
        Prisma.UserUpdateInput,
        Prisma.UserUncheckedUpdateInput
      > = {
        isOnboardingEnabled,
        completedOnboardingTours,
      };

      if (isOnboardingEnabled && !user.isOnboardingEnabled) {
        data.completedOnboardingTours = [];
      }

      const updatedUser = await updateUserById(user.id, data);

      revalidatePath("/dashboard");
      return {
        success: true,
      };
    },
  );
