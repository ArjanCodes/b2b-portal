import { formData } from "@/lib/formData";
import { z } from "zod";

export const assignSeatActionSchema = z
  .object({
    seats: z.array(
      z.object({
        name: z.string(),
        email: z.string().email({
          message: "Invalid email address",
        }),
      }),
    ),
  })
  .superRefine((data, ctx) => {
    if (data.seats.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "At least one seat must be assigned",
      });
    }

    // Unique email check
    const emails = new Set<string>();
    for (const seat of data.seats) {
      if (emails.has(seat.email)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Duplicate email addresses found",

          path: ["seats"],
        });
      }

      emails.add(seat.email);
    }
  });

// Might be moved later in the schema above
export const assignSeatBindArgsSchema: [productId: z.ZodString] = [z.string()];

export const bulkSeatAssignmentSchema = formData().pipe(
  z.object({
    bulkUpload: z.instanceof(File),
  }),
);

// Might be moved later in the schema above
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
