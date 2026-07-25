import { z } from "zod";

const baseEmailSchema = z.object({
  email: z
    .email({ error: "Please provide a valid email address" })
    .toLowerCase(),
});

const passwordSchema = baseEmailSchema.extend({
  password: z.string().min(1, {
    error: "Password is required",
  }),
});

const codeSchema = baseEmailSchema.extend({
  code: z.string().length(6, {
    error: "Code must be 6 characters long",
  }),
});

export const changeEmailSchema = passwordSchema.or(codeSchema);

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(255),
    newPassword: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(255),
    confirmPassword: z
      .string()
      .min(8, "Password must be at least 8 characters"),
  })
  .superRefine(({ confirmPassword, newPassword, currentPassword }, ctx) => {
    if (newPassword === currentPassword) {
      ctx.addIssue({
        code: "custom",
        message: "New password must be different from the current password",
        path: ["newPassword"],
      });
    }

    if (confirmPassword !== newPassword) {
      ctx.addIssue({
        code: "custom",
        message: "The passwords do not match",
        path: ["confirmPassword"],
      });
    }
  });

export const twoFactorVerifySchema = z.object({
  code: z.string().length(6),
});

export const updateUserSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
});
