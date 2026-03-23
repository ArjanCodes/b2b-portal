import { z } from "zod";

export const updateCoursesSchema = z.object({
  courses: z.array(
    z.object({
      id: z.string(),
      visible: z.boolean(),
    }),
  ),
});
