import { z } from "@hono/zod-openapi";
import { formData } from "@/lib/helpers/form-data";
import { emailSchema } from "@/lib/schema";

export const createLearnerActionSchema = z
  .object({
    learners: z.array(
      z.object({
        name: z.string(),
        email: emailSchema,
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
  email: emailSchema,
});

export const assignSeatToLearnerSchema = z.object({
  learnerId: z.string().min(1, "Learner ID is required"),
  courseId: z.string().min(1, "Course ID is required"),
});

export const unassignSeatFromLearnerSchema = z.object({
  seatId: z.string().min(1, "Seat ID is required"),
});

export const createLearnerSchema = z.object({
  organizationId: z.string().min(1, {
    error: "Organization ID is required",
  }),
  email: emailSchema,
  name: z.string().min(2, {
    error: "Name is required and must be at least 2 characters",
  }),
});

export const deleteLearnersSchema = z.object({
  organizationId: z.string().min(1, {
    error: "Organization ID is required",
  }),
  email: emailSchema,
});

const OBJECT_ID = /^[0-9a-f]{24}$/;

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
  assignedAt: z.date().nullable().openapi({ example: "2021-01-01T00:00:00Z" }),
});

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

export const LearnerCreateSchema = z
  .object({
    name: z.string().openapi({ description: "The name of the learner." }),
    email: emailSchema.openapi({
      description: "The email address of the learner.",
    }),
  })
  .openapi("Learner Create");

export const LearnerUpdateSchema = z
  .object({
    name: z
      .string()
      .optional()
      .openapi({ description: "The name of the learner." }),
    email: emailSchema.optional().openapi({
      description:
        "The email address of the learner. Updating this email does not affect existing seat assignments.",
    }),
    metadata: MetadataSchema.optional().openapi({
      description:
        "Additional metadata associated with the learner, such as custom fields. Set a field to null to remove it.",
    }),
  })
  .openapi("Learner Update");
