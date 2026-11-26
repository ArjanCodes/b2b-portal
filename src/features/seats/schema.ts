import { z } from "@hono/zod-openapi";
import { formData } from "@/lib/helpers/form-data";
import { emailSchema } from "@/lib/schema";

export const assignSeatActionSchema = z
  .object({
    seats: z.array(
      z.object({
        name: z.string(),
        email: emailSchema,
      }),
    ),
    courseId: z.string(),
  })
  .superRefine((data, ctx) => {
    if (data.seats.length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "At least one seat must be assigned",
      });
    }

    const emails = new Set<string>();
    for (const seat of data.seats) {
      if (emails.has(seat.email)) {
        ctx.addIssue({
          code: "custom",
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

export const createEmptySeatsSchema = z.object({
  organizationId: z.string().min(1, {
    error: "Organization ID is required",
  }),
  courseId: z.string().min(1, {
    error: "Course ID is required",
  }),
  seats: z.coerce
    .number()
    .int()
    .min(1, {
      error: "Please provide a valid number of seats",
    })
    .max(100),
});

export const assignSeatSchema = z.object({
  seatId: z.string().min(1, {
    error: "Seat ID is required",
  }),
  courseId: z.string().min(1, {
    error: "Course ID is required",
  }),
  name: z.string().min(2, {
    error: "Name is required and must be at least 2 characters",
  }),
  email: emailSchema,
});

export const revokeSeatSchema = z.object({
  seatId: z.string().min(1, {
    error: "Seat ID is required",
  }),
});

export const deleteSeatsSchema = z.object({
  organizationId: z.string().min(1, {
    error: "Organization ID is required",
  }),
  seats: z.array(
    z.object({
      id: z.string().min(1, {
        error: "Seat ID is required",
      }),
      courseId: z.string().min(1, {
        error: "Course ID is required",
      }),
    }),
  ),
});

export const revokeSeatsSchema = z.object({
  organizationId: z.string().min(1, {
    error: "Organization ID is required",
  }),
  seats: z.array(
    z.object({
      id: z.string().min(1, {
        error: "Seat ID is required",
      }),
      courseId: z.string().min(1, {
        error: "Course ID is required",
      }),
    }),
  ),
});

const OBJECT_ID = /^[0-9a-f]{24}$/;

const courseIdParam = z
  .string()
  .regex(OBJECT_ID)
  .openapi({
    param: { name: "id", in: "path" },
    example: "5f9f1b3b4f3c4b001f3c4b00",
  });

export const SeatListParamsSchema = z.object({ id: courseIdParam });

export const SeatItemParamsSchema = z.object({
  id: courseIdParam,
  seatId: z
    .string()
    .regex(OBJECT_ID)
    .openapi({
      param: { name: "seatId", in: "path" },
      example: "5f9f1b3b4f3c4b001f3c4b01",
    }),
});

const SeatCreateInputSchema = z
  .object({
    name: z
      .string()
      .openapi({ description: "The name of the user to assign the seat to." }),
    email: emailSchema.openapi({
      description: "The email address of the user to assign the seat to.",
    }),
  })
  .openapi("Seat Create");

export const SeatAssignBodySchema = z
  .union([SeatCreateInputSchema, z.array(SeatCreateInputSchema)])
  .superRefine((data, ctx) => {
    if (Array.isArray(data)) {
      if (data.length === 0) {
        ctx.addIssue({
          code: "custom",
          message: "At least one seat must be assigned",
        });
      }
      const emails = new Set<string>();
      for (const seat of data) {
        if (emails.has(seat.email)) {
          ctx.addIssue({
            code: "custom",
            message:
              "Duplicate email addresses found, please remove them before continuing",
          });
        }
        emails.add(seat.email);
      }
    }
  });

export const SeatUpdateSchema = z.object({
  metadata: z.record(z.string(), z.unknown()).optional(),
});

const SeatLearnerSchema = z.object({
  id: z.string().openapi({ example: "5f9f1b3b4f3c4b001f3c4b00" }),
  name: z.string().openapi({ example: "John Doe" }),
  email: z.string().openapi({ example: "info@example.com" }),
});

const CourseRefSchema = z.object({
  id: z.string().openapi({ example: "5f9f1b3b4f3c4b001f3c4b00" }),
  name: z.string().openapi({ example: "Course Name" }),
});

const MetadataSchema = z.record(z.string(), z.any());

export const SeatSchema = z
  .object({
    id: z.string().openapi({ example: "5f9f1b3b4f3c4b001f3c4b00" }),
    learner: SeatLearnerSchema.nullable(),
    assignedAt: z
      .date()
      .nullable()
      .openapi({ example: "2021-01-01T00:00:00Z" }),
  })
  .openapi("Seat");

// Declared here, not in `core`: client components import this file, and `core`
// must stay out of the client bundle.
export const seatAssignmentFailureReasons = [
  "seat_unavailable",
  "grant_failed",
] as const;

export type SeatAssignmentFailureReason =
  (typeof seatAssignmentFailureReasons)[number];

export const SeatAssignResultSchema = z.array(
  z.discriminatedUnion("status", [
    z
      .object({
        status: z.literal("assigned"),
        seat: SeatSchema,
      })
      .openapi("Seat Assigned"),
    z
      .object({
        status: z.literal("failed"),
        learner: SeatLearnerSchema,
        reason: z.enum(seatAssignmentFailureReasons).openapi({
          description:
            "Why the learner was not assigned: no seat could be claimed, or granting course access failed.",
        }),
        message: z.string(),
      })
      .openapi("Seat Assignment Failed"),
  ]),
);

export const SeatDetailSchema = z.object({
  id: z.string().openapi({ example: "5f9f1b3b4f3c4b001f3c4b00" }),
  learner: SeatLearnerSchema.nullable(),
  course: CourseRefSchema,
  assignedAt: z.date().nullable().openapi({ example: "2021-01-01T00:00:00Z" }),
  metadata: MetadataSchema.nullable(),
});
