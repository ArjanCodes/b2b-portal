import { z } from "zod";

export const createOrderActionSchema = z.object({
  stripeProductId: z.string(),
  quantity: z.coerce
    .number()
    .int()
    .min(1, {
      message: "Please provide a valid number of seats",
    })
    .max(100),
  reference: z.string().optional(),
});
