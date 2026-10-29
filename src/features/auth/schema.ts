import { Currency } from "@prisma/client";
import { z } from "zod";

export const acceptInvitationSchema = z
  .object({
    email: z
      .email({ error: "Please provide a valid email address" })
      .toLowerCase(),
    password: z
      .string()
      .min(8, {
        error: "Password must be at least 8 characters long",
      })
      .max(255, {
        error: "Password must be at most 255 characters long",
      }),
    confirmPassword: z
      .string()
      .min(8, {
        error: "Password must be at least 8 characters long",
      })
      .max(255, {
        error: "Password must be at most 255 characters long",
      }),
    code: z
      .string()
      .min(1, { error: "Code is required" })
      // Invitation codes are uppercase and drawn from an unambiguous alphabet;
      // normalize hand-typed input so case/whitespace don't break the lookup.
      .transform((value) => value.trim().toUpperCase()),
  })
  .superRefine((data, ctx) => {
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: "custom",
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
      error: "Token is required",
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
  email: z
    .email({
      error: "Please provide a valid email address",
    })
    .toLowerCase(),
  password: z
    .string()
    .min(8, {
      error: "Password must be at least 8 characters long",
    })
    .max(255, {
      error: "Password must be less than 255 characters long",
    }),
});

export const requestResetPasswordSchema = z.object({
  email: z
    .email({ error: "Please provide a valid email address" })
    .toLowerCase(),
});

export const signupSchema = z.object({
  email: z
    .email({ error: "Please provide a valid email address" })
    .toLowerCase()
    .refine((email) => !email.endsWith("@gmail.com"), {
      error: "Provide your business email address",
    }),
  name: z
    .string()
    .min(1, {
      error: "This field is required",
    })
    .max(255, {
      error: "Name must be less than 255 characters",
    }),
  organizationName: z
    .string()
    .min(1, {
      error: "This field is required",
    })
    .max(255, {
      error: "Organization name must be less than 255 characters",
    }),
  password: z
    .string()
    .min(6, {
      error: "Password must be at least 6 characters",
    })
    .max(255, {
      error: "Password must be less than 255 characters",
    }),
  taxId: z.string().optional(),
  currency: z.enum(Currency).optional(),
  billingAddress: z.object({
    line1: z
      .string()
      .min(1, {
        error: "This field is required",
      })
      .max(255, {
        error: "Address line 1 must be less than 255 characters",
      }),
    line2: z.string().optional(),
    city: z
      .string()
      .min(1, {
        error: "This field is required",
      })
      .max(255, {
        error: "City must be less than 255 characters",
      }),
    state: z.string().optional(),
    postalCode: z
      .string()
      .min(1, {
        error: "This field is required",
      })
      .max(255, {
        error: "Postal code must be less than 255 characters",
      }),
    country: z
      .string()
      .min(1, {
        error: "This field is required",
      })
      .max(255, {
        error: "Country must be less than 255 characters",
      }),
  }),
});

export const verifyEmailSchema = z.object({
  code: z.string().length(6, {
    error: "Code must be 6 characters long",
  }),
});

export const verifyTotpSchema = z.object({
  code: z.string().length(6, {
    error: "Code must be 6 characters long",
  }),
});

export const impersonateUserSchema = z.object({
  userId: z.string().min(1, {
    error: "User ID is required",
  }),
});
