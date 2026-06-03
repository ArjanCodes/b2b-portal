import { z } from "zod";

export const inviteMemberSchema = z.object({
  name: z.string().min(1, { message: "Name is required" }),
  email: z.string().email({ message: "Please provide a valid email address" }),
  role: z.enum(["ADMIN", "USER"]).default("ADMIN").optional(),
});

export const reinviteOrganizationMemberSchema = z.object({
  email: z.string().email({ message: "Please provide a valid email address" }),
});

export const uninviteOrganizationMemberSchema = z.object({
  email: z.string().email({ message: "Please provide a valid email address" }),
});

export const removeOrganizationMemberSchema = z.object({
  memberUserId: z.string().min(1, { message: "Member user ID is required" }),
});

export const updateOrganizationSchema = z.object({
  organizationName: z.string().min(2, {
    message: "Organization name is required",
  }),
});

export const addOrganizationSchema = z.object({
  name: z.string().min(2, {
    message: "Organization name must be at least 2 characters.",
  }),
  contactPerson: z.object({
    email: z.string().email({
      message: "Invalid email address",
    }),
    name: z.string().min(2, {
      message: "Contact person name must be at least 2 characters.",
    }),
  }),
  // Stripe customer id always starts with cus_
  stripeCustomerId: z
    .string()
    .regex(/^cus_[a-zA-Z0-9]{14,}$/, {
      message: "Invalid Stripe customer ID",
    })
    .optional(),
  billingEmail: z.string().email({
    message: "Invalid email address",
  }),
});

export const deleteOrganizationSchema = z.object({
  organizationId: z.string().min(1, {
    message: "Organization ID is required",
  }),
});

export const adminUpdateOrganizationSchema = z.object({
  organizationId: z.string().min(1, {
    message: "Organization ID is required",
  }),
  active: z.boolean().default(false),
  name: z.string().min(2, {
    message: "Organization name must be at least 2 characters.",
  }),
  billingEmail: z
    .string()
    .email({
      message: "Invalid email address",
    })
    .optional(),
  // Stripe customer id always starts with cus_
  stripeCustomerId: z.string().regex(/^cus_[a-zA-Z0-9]{14,}$/, {
    message: "Invalid Stripe customer ID",
  }),
  seatAccessPolicy: z
    .enum(["INVOICE_FINALIZED", "PAYMENT_RECEIVED"])
    .default("INVOICE_FINALIZED"),
  invoiceFinalizationPolicy: z.enum(["AUTOMATIC", "MANUAL"]).default("MANUAL"),
  paymentTermDays: z.coerce
    .number()
    .int()
    .min(1, {
      message: "Payment term days must be at least 1 day.",
    })
    .default(30),
  billingAddress: z.object({
    line1: z.string().min(1, {
      message: "Address line 1 is required",
    }),
    line2: z.string().nullable(),
    city: z.string().min(1, {
      message: "City is required",
    }),
    postalCode: z.string().min(1, {
      message: "Postal code is required",
    }),
    state: z.string().nullable(),
    country: z.string().min(1, {
      message: "Country is required",
    }),
  }),
  taxId: z.string().optional(),
  discountPercentage: z.coerce
    .number()
    .min(0, { message: "Discount percentage must be at least 0%" })
    .max(100, { message: "Discount percentage cannot exceed 100%" })
    .optional(),
  notes: z.string().optional(),
});

export const createUserSchema = z.object({
  organizationId: z.string().min(1, {
    message: "Organization ID is required",
  }),
  email: z.string().email({ message: "Please provide a valid email address" }),
  name: z.string().min(2, {
    message: "Name is required and must be at least 2 characters",
  }),
  role: z.enum(["ADMIN", "USER"]).default("ADMIN"),
});

export const deleteUserSchema = z.object({
  organizationId: z.string().min(1, {
    message: "Organization ID is required",
  }),
  email: z.string().email({ message: "Please provide a valid email address" }),
});

export const sendPasswordResetSchema = z.object({
  users: z.array(
    z.object({
      organizationId: z.string(),
      adminEmail: z.string().email(),
    }),
  ),
});
