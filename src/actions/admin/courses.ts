"use server";

import { updateCourseById } from "@/lib/crud/courses";
import { sysAdminActionClient } from "@/lib/safe-action";
import { updateCoursesSchema } from "@/validations/admin/courses";

export const updateCoursesVisibilityAction = sysAdminActionClient
  .schema(updateCoursesSchema)
  .action(async ({ parsedInput }) => {
    const { courses } = parsedInput;

    for (const course of courses) {
      await updateCourseById(course.id, { archived: !course.visible });
    }

    return { success: true };
  });
