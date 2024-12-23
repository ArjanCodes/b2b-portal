import { z } from "zod";

export const requestResetPasswordSchema = z.object({
  email: z.string().email({ message: "Please provide a valid email address" }),
});
