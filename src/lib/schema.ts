import { z } from "@hono/zod-openapi";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Please provide a valid email address" }))
  .openapi({ format: "email" });
