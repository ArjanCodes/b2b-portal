import { z } from "zod";

export const completeOnboardingSchema = z.object({
  tourName: z.string(),
});
