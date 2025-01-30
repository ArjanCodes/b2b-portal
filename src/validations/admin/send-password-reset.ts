import { z } from "zod";

export const sendPasswordResetSchema = z.object({
  organizationIds: z.array(
    z.string().min(1, {
      message: "Organization IDs are required",
    }),
  ),
});
