import { z } from "zod";

export const orderQuantitySchema = z.coerce
  .number()
  .int()
  .min(1, {
    error: "Quantity is required and must be at least 1",
  })
  .max(100);

export const createOrderActionSchema = z.object({
  stripeProductId: z.string(),
  quantity: orderQuantitySchema,
  reference: z.string().optional(),
  promoCode: z.string().optional(),
});
