import { z } from "@hono/zod-openapi";
import { formData } from "@/lib/helpers/form-data";

export const createLearnerActionSchema = z
  .object({
    learners: z.array(
      z.object({
        name: z.string(),
        email: z
          .email({ error: "Please provide a valid email address" })
          .toLowerCase(),
        courseIds: z.array(z.string()),
      }),
    ),
  })
  .superRefine((data, ctx) => {
    if (data.learners.length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "At least one learner must be assigned",
      });
    }

    // Unique email check
    const emails = new Set<string>();
    for (const learner of data.learners) {
      if (emails.has(learner.email)) {
        ctx.addIssue({
          code: "custom",
          message: "Duplicate email addresses found",

          path: ["learners"],
        });
      }

      emails.add(learner.email);
    }
  });

export const bulkCreateLearnersSchema = formData().pipe(
  z.object({
    bulkUpload: z.instanceof(File),
  }),
);

export const deleteLearnerActionSchema = z.object({
  learnerId: z.string(),
});

export const bulkDeleteLearnersActionSchema = z.object({
  learnerIds: z.array(z.string()),
});

export const updateLearnerDetailsSchema = z.object({
  learnerId: z.string().min(1, "Learner ID is required"),
  name: z.string().min(1, "Name is required"),
  email: z.email("Please provide a valid email address").toLowerCase(),
});

export const assignSeatToLearnerSchema = z.object({
  learnerId: z.string().min(1, "Learner ID is required"),
  courseId: z.string().min(1, "Course ID is required"),
});

export const unassignSeatFromLearnerSchema = z.object({
  seatId: z.string().min(1, "Seat ID is required"),
});

// --- admin (was validations/admin/learners.ts) ---

export const createLearnerSchema = z.object({
  organizationId: z.string().min(1, {
    error: "Organization ID is required",
  }),
  email: z
    .email({ error: "Please provide a valid email address" })
    .toLowerCase(),
  name: z.string().min(2, {
    error: "Name is required and must be at least 2 characters",
  }),
});

export const deleteLearnersSchema = z.object({
  organizationId: z.string().min(1, {
    error: "Organization ID is required",
  }),
  email: z
    .email({ error: "Please provide a valid email address" })
    .toLowerCase(),
});

// --- public v0 API (drives both request validation and the OpenAPI doc) ---

const OBJECT_ID = /^[0-9a-f]{24}$/;

/**
 * Free-form metadata: an arbitrary key/value bag persisted as JSON. Rendered as
 * `object` with `additionalProperties: true` so it documents honestly without
 * forcing the rest of the response to drop strictness. The element type is
 * `z.any()` (not `z.unknown()`) so the inferred value is assignable to the
 * JSON value the response serializer expects.
 */
const MetadataSchema = z.record(z.string(), z.any());

export const LearnerIdParamSchema = z.object({
  id: z
    .string()
    .regex(OBJECT_ID)
    .openapi({
      param: { name: "id", in: "path" },
      example: "5f9f1b3b4f3c4b001f3c4b00",
    }),
});

const LearnerSeatSchema = z.object({
  id: z.string().openapi({ example: "5f9f1b3b4f3c4b001f3c4b00" }),
  course: z.object({
    id: z.string().openapi({ example: "5f9f1b3b4f3c4b001f3c4b00" }),
    name: z.string().openapi({ example: "Course Name" }),
  }),
  // `z.date()` documents as `string`/`date-time` while accepting the Prisma
  // `Date` the handler returns, so no `.toISOString()` mapping is needed.
  assignedAt: z.date().nullable().openapi({ example: "2021-01-01T00:00:00Z" }),
});

/**
 * The `Learner` response component. Strict against the handler's
 * `learnerApiSelect` payload: `metadata` is nullable (`Json?` column), `seats`
 * is always present (possibly empty).
 */
export const LearnerSchema = z
  .object({
    id: z.string().openapi({ example: "5f9f1b3b4f3c4b001f3c4b00" }),
    name: z.string().openapi({ example: "John Doe" }),
    email: z.string().openapi({ example: "info@example.com" }),
    seats: z.array(LearnerSeatSchema),
    metadata: MetadataSchema.nullable().openapi({
      description:
        "Additional metadata associated with the learner, such as custom fields.",
    }),
  })
  .openapi("Learner");

/** Request body for `POST /learners`. */
export const LearnerCreateSchema = z
  .object({
    name: z.string().openapi({ description: "The name of the learner." }),
    email: z
      .email({ error: "Please provide a valid email address" })
      .toLowerCase()
      .openapi({ description: "The email address of the learner." }),
  })
  .openapi("Learner Create");

/** Request body for `PUT /learners/{id}` — every field optional. */
export const LearnerUpdateSchema = z
  .object({
    name: z
      .string()
      .optional()
      .openapi({ description: "The name of the learner." }),
    email: z
      .email({ error: "Please provide a valid email address" })
      .toLowerCase()
      .optional()
      .openapi({
        description:
          "The email address of the learner. Updating this email does not affect existing seat assignments.",
      }),
    metadata: MetadataSchema.optional().openapi({
      description:
        "Additional metadata associated with the learner, such as custom fields. Set a field to null to remove it.",
    }),
  })
  .openapi("Learner Update");
