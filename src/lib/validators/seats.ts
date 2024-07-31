import { z } from "zod";

export const assignSeatSchema = z.union([
  z.object({
    name: z.string(),
    email: z.string().email(),
  }),
  z.array(
    z.object({
      name: z.string(),
      email: z.string().email(),
    }),
  ),
]);

export const unassignSeatSchema = z.object({
  productId: z.string(),
  seatIds: z.array(z.string()),
});
