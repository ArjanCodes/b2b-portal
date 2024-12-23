import { z } from "zod";

export const assignSeatsSchema = z
  .union([
    z.object({
      name: z.string(),
      email: z
        .string()
        .email({ message: "Please provide a valid email address" }),
    }),
    z.array(
      z.object({
        name: z.string(),
        email: z
          .string()
          .email({ message: "Please provide a valid email address" }),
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
