import { z } from "zod";

export const assignSeatSchema = z
  .union([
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
  ])
  .superRefine((data, ctx) => {
    if (Array.isArray(data)) {
      if (data.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "At least one seat must be assigned",
        });
      }
      const emails = new Set<string>();
      for (const seat of data) {
        if (emails.has(seat.email)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message:
              "Duplicate email addresses found, please remove them before continuing",
          });
        }

        emails.add(seat.email);
      }
    }
  });

export const unassignSeatSchema = z.object({
  productId: z.string(),
  seatIds: z.array(z.string()),
});
