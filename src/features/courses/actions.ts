"use server";

import { updateCourseById } from "@/features/courses/db";
import { sysAdminActionClient } from "@/lib/safe-action";
import { updateCoursesSchema } from "@/features/courses/schema";

export const updateCoursesVisibilityAction = sysAdminActionClient
  .schema(updateCoursesSchema)
  .action(async ({ parsedInput }) => {
    const { courses } = parsedInput;

    for (const course of courses) {
      await updateCourseById(course.id, { archived: !course.visible });
    }

    return { success: true };
  });
