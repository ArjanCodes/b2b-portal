import { z } from "zod";
import { zfd } from "zod-form-data";

export const changePasswordSchema = zfd
  .formData({
    password: zfd.text(z.string().min(8).max(255)),
    confirmPassword: zfd.text(z.string().min(8).max(255)),
    token: zfd.text(z.string().min(1).max(255)),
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
