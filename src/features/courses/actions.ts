"use server";

import { updateCourseById } from "@/features/courses/db";
import { updateCoursesSchema } from "@/features/courses/schema";
import { sysAdminActionClient } from "@/lib/safe-action";

export const updateCoursesVisibilityAction = sysAdminActionClient
  .inputSchema(updateCoursesSchema)
  .action(async ({ parsedInput }) => {
    const { courses } = parsedInput;

    for (const course of courses) {
      await updateCourseById(course.id, { archived: !course.visible });
    }

    return { success: true };
  });
