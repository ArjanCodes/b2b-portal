import { z } from "zod";

export const signupSchema = z.object({
  email: z.string().email({ message: "Please provide a valid email address" }),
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
  taxId: z
    .string()
    .min(1, {
      message: "This field is required",
    })
    .max(255, {
      message: "Tax ID must be less than 255 characters",
    })
    .optional(),
  billingAddress: z.object({
    line1: z
      .string()
      .min(1, {
        message: "This field is required",
      })
      .max(255, {
        message: "Address line 1 must be less than 255 characters",
      }),
    line2: z
      .string()
      .max(255, {
        message: "Address line 2 must be less than 255 characters",
      })
      .optional(),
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
