import { z } from "zod";

export const updateOrganizationSchema = z.object({
  organizationName: z.string().min(2, {
    message: "Organization name is required",
  }),
});
