"use server";

import { validateBrowserSession } from "@/lib/auth/session";
import { updateUserById } from "@/lib/crud/users";
import { ActionError, authActionClient } from "@/lib/safe-action";
import { onboardingSettingsSchema } from "@/validations/onboarding/update-settings";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";

export const updateOnboardingSettingsAction = authActionClient
  .schema(onboardingSettingsSchema)
  .action(
    async ({
      parsedInput: { isOnboardingEnabled, completedOnboardingTours },
    }) => {
      const { user, session } = await validateBrowserSession();
      if (!session || !user) {
        throw new ActionError("Unauthorized");
      }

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
