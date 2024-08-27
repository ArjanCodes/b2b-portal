import { z } from "zod";

export const createUserSchema = z.object({
  organizationId: z.string().min(1, {
    message: "Organization ID must be at least 1 character",
  }),
  email: z.string().email(),
  name: z.string().min(2, {
    message: "Name must be at least 2 characters.",
  }),
  role: z.enum(["ADMIN", "USER"]).default("ADMIN"),
});

export const deleteUserSchema = z.object({
  organizationId: z.string().min(1),
  email: z.string().email(),
});
