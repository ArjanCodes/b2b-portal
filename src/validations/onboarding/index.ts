import { OnboardingTour } from "@prisma/client";
import { z } from "zod";

export const restartOnboardingSchema = z.object({
  tourName: z.nativeEnum(OnboardingTour),
});

export const completeOnboardingSchema = z.object({
  tourName: z.nativeEnum(OnboardingTour),
});
