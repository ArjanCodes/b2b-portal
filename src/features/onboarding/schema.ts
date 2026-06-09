import { OnboardingTour } from "@prisma/client";
import { z } from "zod";

export const restartOnboardingSchema = z.object({
  tourName: z.enum(OnboardingTour),
});

export const completeOnboardingSchema = z.object({
  tourName: z.enum(OnboardingTour),
});

// --- settings (was validations/onboarding/update-settings.ts) ---

export const onboardingSettingsSchema = z.object({
  isOnboardingEnabled: z.boolean(),
  completedOnboardingTours: z.array(z.enum(OnboardingTour)).optional(),
});
