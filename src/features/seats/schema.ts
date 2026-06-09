import { z } from "zod";
import { formData } from "@/lib/helpers/form-data";

// --- dashboard (was validations/seat/index.ts) ---

export const assignSeatActionSchema = z
  .object({
    seats: z.array(
      z.object({
        name: z.string(),
        email: z
          .string()
          .email({ message: "Please provide a valid email address" }),
      }),
    ),
    courseId: z.string(),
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

export type AssignSeatActionInput = z.infer<typeof assignSeatActionSchema>;

export const bulkSeatAssignmentSchema = formData().pipe(
  z.object({
    courseId: z.string(),
    bulkUpload: z.instanceof(File),
  }),
);

export const unassignSeatActionSchema = z.object({
  seatId: z.string(),
  courseId: z.string(),
});

// --- admin (was validations/admin/seats.ts) ---

export const createEmptySeatsSchema = z.object({
  organizationId: z.string().min(1, {
    message: "Organization ID is required",
  }),
  courseId: z.string().min(1, {
    message: "Course ID is required",
  }),
  seats: z.coerce
    .number()
    .int()
    .min(1, {
      message: "Please provide a valid number of seats",
    })
    .max(100),
});

export const assignSeatSchema = z.object({
  seatId: z.string().min(1, {
    message: "Seat ID is required",
  }),
  courseId: z.string().min(1, {
    message: "Course ID is required",
  }),
  name: z.string().min(2, {
    message: "Name is required and must be at least 2 characters",
  }),
  email: z.string().email({ message: "Please provide a valid email address" }),
});

export const revokeSeatSchema = z.object({
  seatId: z.string().min(1, {
    message: "Seat ID is required",
  }),
});

export const deleteSeatsSchema = z.object({
  organizationId: z.string().min(1, {
    message: "Organization ID is required",
  }),
  seats: z.array(
    z.object({
      id: z.string().min(1, {
        message: "Seat ID is required",
      }),
      courseId: z.string().min(1, {
        message: "Course ID is required",
      }),
    }),
  ),
});
