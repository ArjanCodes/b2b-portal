import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email({
    message: "Please provide a valid email address",
  }),
  password: z
    .string()
    .min(8, {
      message: "Password must be at least 8 characters long",
    })
    .max(255, {
      message: "Password must be less than 255 characters long",
    }),
});
