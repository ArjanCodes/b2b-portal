import { z } from "zod";

export const createOrderActionSchema = z.object({
  stripeProductId: z.string(),
  quantity: z.coerce.number().int().min(1).max(100),
  reference: z.string().optional(),
});
