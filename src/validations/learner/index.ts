import { formData } from "@/lib/formData";
import { z } from "zod";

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
