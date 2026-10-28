import { z } from "zod";

// Quantity bounds mirror direct orders (orders/schema.ts).
const quantitySchema = z.coerce
  .number()
  .int()
  .min(1, {
    error: "Quantity is required and must be at least 1",
  })
  .max(100);

export const createQuoteSchema = z.object({
  organizationId: z.string().min(1, { error: "Select an organization" }),
  stripeProductId: z.string(),
  quantity: quantitySchema,
  reference: z.string().optional(),
  promoCode: z.string().optional(),
  expiresInDays: z.coerce.number().int().min(1).max(365).default(30),
  discountPct: z.coerce.number().int().min(0).max(100).default(0),
});

export const quoteIdSchema = z.object({
  organizationId: z.string(),
  quoteId: z.string(),
});

export const requestQuoteSchema = z.object({
  stripeProductId: z.string(),
  quantity: quantitySchema,
});
