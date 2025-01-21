import { z } from "zod";

export const createLearnerSchema = z.object({
  organizationId: z.string().min(1, {
    message: "Organization ID is required",
  }),
  email: z.string().email({ message: "Please provide a valid email address" }),
  name: z.string().min(2, {
    message: "Name is required and must be at least 2 characters",
  }),
});

export const deleteLearnersSchema = z.object({
  organizationId: z.string().min(1, {
    message: "Organization ID is required",
  }),
  email: z.string().email({ message: "Please provide a valid email address" }),
});
