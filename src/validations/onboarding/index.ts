import { OnboardingTour } from "@prisma/client";
import { z } from "zod";

export const completeOnboardingSchema = z.object({
  tourName: z.nativeEnum(OnboardingTour),
});
