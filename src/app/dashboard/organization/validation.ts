import { formData } from "@/lib/zfd";
import { z } from "zod";

export const updateOrganizationSchema = formData().pipe(
  z.object({
    name: z.string(),
  }),
);

export const updateOrganizationActionBindArgsSchema: [
  organizationId: z.ZodString,
] = [z.string()];

export const updateBillingAddressSchema = z.object({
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
});

export const updateBillingAddressActionBindArgsSchema: [
  stripeCustomerId: z.ZodString,
] = [z.string()];
