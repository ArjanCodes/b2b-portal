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
  active: z.boolean().default(false),
  name: z.string().min(2, {
    message: "Organization name must be at least 2 characters.",
  }),
  // Stripe customer id always starts with cus_
  stripeCustomerId: z.string().regex(/^cus_[a-zA-Z0-9]{14,}$/, {
    message: "Invalid Stripe customer ID",
  }),
  seatAccessPolicy: z
    .enum(["INVOICE_FINALIZED", "PAYMENT_RECEIVED"])
    .default("INVOICE_FINALIZED"),
  paymentTermDays: z.coerce
    .number()
    .int()
    .min(1, {
      message: "Payment term days must be at least 1 day.",
    })
    .default(30),
  billingAddress: z.object({
    line1: z.string().min(1),
    line2: z.string().optional(),
    city: z.string().min(1),
    postalCode: z.string().min(1),
    state: z.string().optional(),
    country: z.string().min(1),
  }),
  taxId: z.string(),
});
