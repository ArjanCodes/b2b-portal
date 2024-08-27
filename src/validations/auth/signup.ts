import { z } from "zod";
import { zfd } from "zod-form-data";

export const signupSchema = zfd.formData({
  email: zfd.text(z.string().email()),
  name: zfd.text(z.string().min(1).max(255)),
  organizationName: zfd.text(z.string().min(1).max(255)),
  password: zfd.text(z.string().min(6).max(255)),
});
