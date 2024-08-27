import { z } from "zod";
import { zfd } from "zod-form-data";

export const verifyTotpSchema = zfd.formData({
  code: zfd.text(z.string().length(6)),
});
