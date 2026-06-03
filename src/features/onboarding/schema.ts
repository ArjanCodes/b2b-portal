import { OnboardingTour } from "@prisma/client";
import { z } from "zod";

export const restartOnboardingSchema = z.object({
  tourName: z.nativeEnum(OnboardingTour),
});

export const completeOnboardingSchema = z.object({
  tourName: z.nativeEnum(OnboardingTour),
});

// --- settings (was validations/onboarding/update-settings.ts) ---

export const onboardingSettingsSchema = z.object({
  isOnboardingEnabled: z.boolean(),
  completedOnboardingTours: z.array(z.nativeEnum(OnboardingTour)).optional(),
});
