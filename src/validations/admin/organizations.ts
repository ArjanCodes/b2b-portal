import { z } from "zod";

export const addOrganizationSchema = z.object({
  name: z.string().min(2, {
    message: "Organization name must be at least 2 characters.",
  }),
  // Stripe customer id always starts with cus_
  stripeCustomerId: z.string().regex(/^cus_[a-zA-Z0-9]{14,}$/, {
    message: "Invalid Stripe customer ID",
  }),
});

export const deleteOrganizationSchema = z.object({
  organizationId: z.string().min(1),
});

export const updateOrganizationSchema = z.object({
  organizationId: z.string().min(1),
  name: z.string().min(2, {
    message: "Organization name must be at least 2 characters.",
  }),
  // Stripe customer id always starts with cus_
  stripeCustomerId: z.string().regex(/^cus_[a-zA-Z0-9]{14,}$/, {
    message: "Invalid Stripe customer ID",
  }),
});
