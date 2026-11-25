import { z } from "zod";
import { orderQuantitySchema } from "@/features/orders/schema";

export const createQuoteSchema = z.object({
  organizationId: z.string().min(1, { error: "Select an organization" }),
  stripeProductId: z.string(),
  quantity: orderQuantitySchema,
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
  quantity: orderQuantitySchema,
});
