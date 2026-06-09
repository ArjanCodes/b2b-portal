import { z } from "zod";
import { formData } from "@/lib/helpers/form-data";

export const createLearnerActionSchema = z
  .object({
    learners: z.array(
      z.object({
        name: z.string(),
        email: z
          .string()
          .email({ message: "Please provide a valid email address" }),
        courseIds: z.array(z.string()),
      }),
    ),
  })
  .superRefine((data, ctx) => {
    if (data.learners.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "At least one learner must be assigned",
      });
    }

    // Unique email check
    const emails = new Set<string>();
    for (const learner of data.learners) {
      if (emails.has(learner.email)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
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
  email: z.string().email("Please provide a valid email address"),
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
    message: "Organization ID is required",
  }),
  email: z.string().email({ message: "Please provide a valid email address" }),
  name: z.string().min(2, {
    message: "Name is required and must be at least 2 characters",
  }),
});

export const deleteLearnersSchema = z.object({
  organizationId: z.string().min(1, {
    message: "Organization ID is required",
  }),
  email: z.string().email({ message: "Please provide a valid email address" }),
});
