import { z } from "zod";

export const createOrderActionSchema = z.object({
  stripeProductId: z.string(),
  quantity: z.coerce
    .number()
    .int()
    .min(2, {
      message: "Quantity must be at least 2",
    })
    .max(100),
  reference: z.string().optional(),
});
