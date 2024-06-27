import { z } from "zod";
import { zfd } from "zod-form-data";

export const verifyEmailSchema = zfd.formData({
  code: zfd.text(z.string().length(6)),
});
