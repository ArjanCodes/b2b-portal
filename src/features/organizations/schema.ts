import { z } from "@hono/zod-openapi";
import { Currency } from "@prisma/client";
import { organizationStatusActions } from "@/features/organizations/status";
import { emailSchema } from "@/lib/schema";

export const inviteMemberSchema = z.object({
  name: z.string().min(1, { error: "Name is required" }),
  email: emailSchema,
  role: z.enum(["ADMIN", "USER"]).default("ADMIN").optional(),
});

export const reinviteOrganizationMemberSchema = z.object({
  email: emailSchema,
});

export const uninviteOrganizationMemberSchema = z.object({
  email: emailSchema,
});

export const removeOrganizationMemberSchema = z.object({
  memberUserId: z.string().min(1, { error: "Member user ID is required" }),
});

export const updateOrganizationSchema = z.object({
  organizationName: z.string().min(2, {
    error: "Organization name is required",
  }),
});

export const setOrganizationCurrencySchema = z.object({
  currency: z.enum(Currency),
});

export const adminSetOrganizationCurrencySchema = z.object({
  organizationId: z.string().min(1, { error: "Organization ID is required" }),
  currency: z.enum(Currency),
});

export const adminCurrencySwitchBlockerSchema = z.object({
  organizationId: z.string().min(1, { error: "Organization ID is required" }),
});

export const addOrganizationSchema = z.object({
  name: z.string().min(2, {
    error: "Organization name must be at least 2 characters.",
  }),
  contactPerson: z.object({
    email: emailSchema,
    name: z.string().min(2, {
      error: "Contact person name must be at least 2 characters.",
    }),
  }),
  stripeCustomerId: z
    .string()
    .regex(/^cus_[a-zA-Z0-9]{14,}$/, {
      error: "Invalid Stripe customer ID",
    })
    .optional(),
  billingEmail: emailSchema,
  currency: z.enum(Currency).default(Currency.eur),
});

export const deleteOrganizationSchema = z.object({
  organizationId: z.string().min(1, {
    error: "Organization ID is required",
  }),
});

export const adminUpdateOrganizationSchema = z.object({
  organizationId: z.string().min(1, {
    error: "Organization ID is required",
  }),
  name: z.string().min(2, {
    error: "Organization name must be at least 2 characters.",
  }),
  billingEmail: emailSchema.optional(),
  stripeCustomerId: z.string().regex(/^cus_[a-zA-Z0-9]{14,}$/, {
    error: "Invalid Stripe customer ID",
  }),
  seatAccessPolicy: z
    .enum(["INVOICE_FINALIZED", "PAYMENT_RECEIVED"])
    .default("INVOICE_FINALIZED"),
  invoiceFinalizationPolicy: z.enum(["AUTOMATIC", "MANUAL"]).default("MANUAL"),
  currency: z.enum(Currency).default(Currency.eur),
  paymentTermDays: z.coerce
    .number()
    .int()
    .min(1, {
      error: "Payment term days must be at least 1 day.",
    })
    .default(30),
  billingAddress: z.object({
    line1: z.string().min(1, {
      error: "Address line 1 is required",
    }),
    line2: z.string().nullable(),
    city: z.string().min(1, {
      error: "City is required",
    }),
    postalCode: z.string().min(1, {
      error: "Postal code is required",
    }),
    state: z.string().nullable(),
    country: z.string().min(1, {
      error: "Country is required",
    }),
  }),
  taxId: z.string().optional(),
  discountPercentage: z.coerce
    .number()
    .min(0, { error: "Discount percentage must be at least 0%" })
    .max(100, { error: "Discount percentage cannot exceed 100%" })
    .optional(),
  notes: z.string().optional(),
});

export const createUserSchema = z.object({
  organizationId: z.string().min(1, {
    error: "Organization ID is required",
  }),
  email: emailSchema,
  name: z.string().min(2, {
    error: "Name is required and must be at least 2 characters",
  }),
  role: z.enum(["ADMIN", "USER"]).default("ADMIN"),
});

export const adminReinviteUserSchema = z.object({
  organizationId: z.string().min(1, {
    error: "Organization ID is required",
  }),
  email: emailSchema,
});

export const deleteUserSchema = z.object({
  organizationId: z.string().min(1, {
    error: "Organization ID is required",
  }),
  email: emailSchema,
});

export const activateOrganizationsAndInviteAdminsSchema = z.object({
  users: z.array(
    z.object({
      organizationId: z.string(),
      adminEmail: emailSchema,
    }),
  ),
});

export const updateOrganizationStatusSchema = z.object({
  organizationId: z.string().min(1, {
    error: "Organization ID is required",
  }),
  action: z.enum(organizationStatusActions),
});

export const adminSendPasswordResetLinkSchema = z.object({
  organizationId: z.string().min(1, {
    error: "Organization ID is required",
  }),
  userId: z.string().min(1, { error: "User ID is required" }),
});

export const adminUpdateUserSchema = z.object({
  organizationId: z.string().min(1, {
    error: "Organization ID is required",
  }),
  kind: z.enum(["user", "invitation"]),
  id: z.string().min(1, { error: "ID is required" }),
  name: z.string().min(2, {
    error: "Name is required and must be at least 2 characters",
  }),
  email: emailSchema,
});

export const OrganizationSchema = z
  .object({
    id: z.string().openapi({ example: "5f9f1b3b4f3c4b001f3c4b00" }),
    name: z.string().openapi({ example: "Acme Corp" }),
    currency: z.enum(Currency).openapi({
      description: "The currency your orders are priced and invoiced in.",
    }),
    seatAccessPolicy: z
      .enum(["invoice_finalized", "payment_received"])
      .openapi({
        description:
          "When the seats of an order are created: once its invoice is finalized, or once it is paid.",
      }),
    invoiceFinalizationPolicy: z.enum(["automatic", "manual"]).openapi({
      description:
        "Whether the invoice of an order is finalized and sent right away, or waits for review first.",
    }),
    discountPct: z.number().min(0).max(100).openapi({
      description:
        "Your organization's standing discount on every order, in percent. 0 when there is none.",
      example: 10,
    }),
  })
  .openapi("Organization");
