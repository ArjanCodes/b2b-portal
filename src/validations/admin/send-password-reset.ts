import { z } from "zod";

export const sendPasswordResetSchema = z.object({
  users: z.array(
    z.object({
      organizationId: z.string(),
      adminEmail: z.string().email(),
    }),
  ),
});
