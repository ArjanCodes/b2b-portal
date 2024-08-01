import { z } from "zod";

export const updateOrganizationSchema = z.object({
  organizationName: z.string().min(2, {
    message: "Organization name is required",
  }),
});

export const updateBillingInformationSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  tax_id: z.string().min(1),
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

export const updateBillingAddressActionBindArgsSchema: [
  stripeCustomerId: z.ZodString,
] = [z.string()];
