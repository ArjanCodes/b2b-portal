import { z } from "zod";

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

export const createUserSchema = z.object({
  organizationId: z.string().min(1, {
    message: "Organization ID must be at least 1 character",
  }),
  email: z.string().email(),
  name: z.string().min(2, {
    message: "Name must be at least 2 characters.",
  }),
  role: z.enum(["ADMIN", "USER"]).default("ADMIN"),
});

export const deleteUserSchema = z.object({
  organizationId: z.string().min(1),
  email: z.string().email(),
});

export const createEmptySeatsSchema = z.object({
  organizationId: z.string().min(1),
  productId: z.string().min(1),
  seats: z.coerce.number().int().min(1).max(100),
});

export const assignSeatSchema = z.object({
  organizationId: z.string().min(1),
  productId: z.string().min(1),
  name: z.string().min(2),
  email: z.string().email(),
});

export const unassignSeatsSchema = z.object({
  organizationId: z.string().min(1),
  productId: z.string().min(1),
  email: z.string().email(),
});

export const deleteSeatsSchema = z.object({
  organizationId: z.string().min(1),
  seatIds: z.array(z.string().min(1)),
});
