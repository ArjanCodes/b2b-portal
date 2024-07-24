import { z } from "zod";

const baseEmailSchema = z.object({
  email: z.string().email(),
});

const passwordSchema = baseEmailSchema.extend({
  password: z.string().min(1),
});

const codeSchema = baseEmailSchema.extend({
  code: z.string().length(6),
});

export const changeEmailSchema = passwordSchema.or(codeSchema);
