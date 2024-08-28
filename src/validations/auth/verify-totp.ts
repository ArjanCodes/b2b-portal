import { z } from "zod";

export const verifyTotpSchema = z.object({
  code: z.string().length(6),
});
