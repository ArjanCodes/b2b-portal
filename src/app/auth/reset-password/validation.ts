import { z } from "zod";
import { zfd } from "zod-form-data";

export const requestPasswordSchema = zfd.formData({
  email: zfd.text(z.string().email()),
});
