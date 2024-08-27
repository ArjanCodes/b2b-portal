import { z } from "zod";

export const createEmptySeatsSchema = z.object({
  organizationId: z.string().min(1),
  productId: z.string().min(1),
  seats: z.coerce.number().int().min(1).max(100),
});

export const assignSeatSchema = z.object({
  seatId: z.string().min(1),
  productId: z.string().min(1),
  name: z.string().min(2),
  email: z.string().email(),
});

export const deleteSeatsSchema = z.object({
  organizationId: z.string().min(1),
  seats: z.array(
    z.object({
      id: z.string().min(1),
      productId: z.string().min(1),
    }),
  ),
});
