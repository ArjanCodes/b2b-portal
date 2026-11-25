import { z } from "zod";
import { emailSchema } from "@/lib/schema";

export const updateBillingInformationSchema = z.object({
  stripeCustomerId: z.string(),
  name: z.string().min(2),
  billingEmail: emailSchema,
  taxId: z.string({ error: "Tax ID is required" }),
  address: z.object({
    line1: z.string().min(1, {
      error: "Address line is required",
    }),
    line2: z.string().optional(),
    city: z.string().min(1, {
      error: "City is required",
    }),
    state: z.string().optional(),
    postal_code: z.string().min(1, {
      error: "Postal code is required",
    }),
    country: z.string().min(1, {
      error: "Country is required",
    }),
  }),
});
