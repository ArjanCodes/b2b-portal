import type { Prisma } from "@prisma/client";
import db from "@/lib/db";

export const getCourseById = async (id: string) => {
  const course = await db.course.findUnique({
    where: {
      id,
    },
  });

  return course;
};

export const getCourseByStripeId = async (stripeProductId: string) => {
  const course = await db.course.findUnique({
    where: {
      stripeProductId,
    },
  });

  return course;
};

export const searchCourses = async <T extends Prisma.CourseFindManyArgs>(
  options?: Prisma.SelectSubset<T, Prisma.CourseFindManyArgs>,
) => {
  const courses = await db.course.findMany(options);
  return courses as Prisma.CourseGetPayload<T>[];
};

export const getCoursesWithAvailableSeats = async (organizationId: string) => {
  const courses = await db.course.findMany({
    select: {
      id: true,
      name: true,
      seats: {
        where: {
          organizationId,
          assignedAt: null,
          learnerId: null,
        },
      },
    },
  });

  return courses;
};

export const createCourse = async (data: Prisma.CourseCreateInput) => {
  const course = await db.course.create({
    data,
  });

  return course;
};

export const updateCourseById = async (
  id: string,
  data: Prisma.XOR<Prisma.CourseUpdateInput, Prisma.CourseUncheckedUpdateInput>,
) => {
  const course = await db.course.update({
    where: { id },
    data,
  });

  return course;
};

export const deleteCourseById = async (id: string) => {
  const course = await db.course.delete({
    where: { id },
  });

  return course;
};
