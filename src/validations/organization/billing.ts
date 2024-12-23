import { z } from "zod";

export const updateBillingInformationSchema = z.object({
  stripeCustomerId: z.string(),
  name: z.string().min(2),
  email: z.string().email({ message: "Please provide a valid email address" }),
  tax_id: z.string().min(1, {
    message: "Tax ID is required",
  }),
  address: z.object({
    line1: z.string().min(1, {
      message: "Address line is required",
    }),
    line2: z.string().optional(),
    city: z.string().min(1, {
      message: "City is required",
    }),
    state: z.string().optional(),
    postal_code: z.string().min(1, {
      message: "Postal code is required",
    }),
    country: z.string().min(1, {
      message: "Country is required",
    }),
  }),
});
