import { z } from "zod";

export const signupSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(255),
  organizationName: z.string().min(1).max(255),
  password: z.string().min(6).max(255),
  taxId: z.string().min(1).max(255),
  billingAddress: z.object({
    line1: z.string().min(1).max(255),
    line2: z.string().optional(),
    city: z.string().min(1).max(255),
    state: z.string().optional(),
    postalCode: z.string().min(1).max(255),
    country: z.string().min(1).max(255),
  }),
});
