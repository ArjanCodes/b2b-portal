import { formData } from "@/lib/zfd";
import { z } from "zod";

export const assignSeatActionSchema = formData().pipe(
  z.object({
    name: z.string(),
    email: z.string().email("Please enter a valid email address"),
  }),
);

export const assignSeatBindArgsSchema: [productId: z.ZodString] = [z.string()];

export const bulkSeatAssignmentSchema = formData().pipe(
  z.object({
    bulkUpload: z.instanceof(File),
  }),
);

export const bulkSeatAssignmentBindArgsSchema: [productId: z.ZodString] = [
  z.string(),
];

export const unassignSeatActionSchema = z.object({
  seatId: z.string(),
  productId: z.string(),
});

export const bulkUnassignSeatActionSchema = z.object({
  seatIds: z.array(z.string()),
  productId: z.string(),
});
