import { z } from "zod";

export const acceptInvitationSchema = z
  .object({
    email: z
      .string()
      .email({ message: "Please provide a valid email address" }),
    password: z
      .string()
      .min(8, {
        message: "Password must be at least 8 characters long",
      })
      .max(255, {
        message: "Password must be at most 255 characters long",
      }),
    confirmPassword: z
      .string()
      .min(8, {
        message: "Password must be at least 8 characters long",
      })
      .max(255, {
        message: "Password must be at most 255 characters long",
      }),
    code: z.string().min(1, { message: "Code is required" }),
  })
  .superRefine((data, ctx) => {
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Passwords do not match",
        path: ["confirmPassword"],
      });
    }
  });

export const changePasswordSchema = z
  .object({
    password: z.string().min(8).max(255),
    confirmPassword: z.string().min(8).max(255),
    token: z.string().min(1, {
      message: "Token is required",
    }),
  })
  .superRefine(({ confirmPassword, password }, ctx) => {
    if (confirmPassword !== password) {
      ctx.addIssue({
        code: "custom",
        message: "The passwords do not match",
        path: ["confirmPassword"],
      });
    }
  });

export const loginSchema = z.object({
  email: z.string().email({
    message: "Please provide a valid email address",
  }),
  password: z
    .string()
    .min(8, {
      message: "Password must be at least 8 characters long",
    })
    .max(255, {
      message: "Password must be less than 255 characters long",
    }),
});

export const requestResetPasswordSchema = z.object({
  email: z.string().email({ message: "Please provide a valid email address" }),
});

export const signupSchema = z.object({
  email: z
    .string()
    .email({ message: "Please provide a valid email address" })
    .refine((email) => !email.endsWith("@gmail.com"), {
      message: "Provide your business email address",
    }),
  name: z
    .string()
    .min(1, {
      message: "This field is required",
    })
    .max(255, {
      message: "Name must be less than 255 characters",
    }),
  organizationName: z
    .string()
    .min(1, {
      message: "This field is required",
    })
    .max(255, {
      message: "Organization name must be less than 255 characters",
    }),
  password: z
    .string()
    .min(6, {
      message: "Password must be at least 6 characters",
    })
    .max(255, {
      message: "Password must be less than 255 characters",
    }),
  taxId: z.string().optional(),
  billingAddress: z.object({
    line1: z
      .string()
      .min(1, {
        message: "This field is required",
      })
      .max(255, {
        message: "Address line 1 must be less than 255 characters",
      }),
    line2: z.string().optional(),
    city: z
      .string()
      .min(1, {
        message: "This field is required",
      })
      .max(255, {
        message: "City must be less than 255 characters",
      }),
    state: z.string().optional(),
    postalCode: z
      .string()
      .min(1, {
        message: "This field is required",
      })
      .max(255, {
        message: "Postal code must be less than 255 characters",
      }),
    country: z
      .string()
      .min(1, {
        message: "This field is required",
      })
      .max(255, {
        message: "Country must be less than 255 characters",
      }),
  }),
});

export const verifyEmailSchema = z.object({
  code: z.string().length(6, {
    message: "Code must be 6 characters long",
  }),
});

export const verifyTotpSchema = z.object({
  code: z.string().length(6, {
    message: "Code must be 6 characters long",
  }),
});

export const impersonateUserSchema = z.object({
  userId: z.string().min(1, {
    message: "User ID is required",
  }),
});
