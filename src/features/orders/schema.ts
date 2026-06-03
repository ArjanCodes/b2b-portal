import { z } from "zod";

export const createOrderActionSchema = z.object({
  stripeProductId: z.string(),
  quantity: z.coerce
    .number()
    .int()
    .min(1, {
      message: "Quantity is required and must be at least 1",
    })
    .max(100),
  reference: z.string().optional(),
  promoCode: z.string().optional(),
});
