import { z } from "zod";
import { zfd } from "zod-form-data";

export const requestResetPasswordSchema = zfd.formData({
  email: zfd.text(z.string().email()),
});
