import { OnboardingTour } from "@prisma/client";
import { z } from "zod";

export const onboardingSettingsSchema = z.object({
  isOnboardingEnabled: z.boolean(),
  completedOnboardingTours: z.array(z.nativeEnum(OnboardingTour)).optional(),
});
