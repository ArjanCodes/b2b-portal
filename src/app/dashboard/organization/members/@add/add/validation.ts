import { z } from "zod";

export const inviteMemberSchema = z.object({
  name: z.string().min(1, { message: "Name is required" }),
  email: z.string().email(),
  role: z.enum(["ADMIN", "USER"]).default("ADMIN").optional(),
});
