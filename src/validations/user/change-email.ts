import { z } from "zod";

const baseEmailSchema = z.object({
  email: z.string().email({ message: "Please provide a valid email address" }),
});

const passwordSchema = baseEmailSchema.extend({
  password: z.string().min(1, {
    message: "Password is required",
  }),
});

const codeSchema = baseEmailSchema.extend({
  code: z.string().length(6, {
    message: "Code must be 6 characters long",
  }),
});

export const changeEmailSchema = passwordSchema.or(codeSchema);
