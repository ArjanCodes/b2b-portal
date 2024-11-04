import { Prisma } from "@prisma/client";
import db from "../db";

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

export const getCourses = async (select?: Prisma.CourseSelect) => {
  const courses = await db.course.findMany({
    select,
  });

  return courses;
};

export const searchCourses = async (
  where: Prisma.CourseWhereInput,
  include?: Prisma.CourseInclude,
  options?: {
    select?: Prisma.CourseSelect;
    take?: Prisma.CourseCountArgs["take"];
    skip?: Prisma.CourseCountArgs["skip"];
    orderBy?: Prisma.CourseCountArgs["orderBy"];
  },
) => {
  const courses = await db.course.findMany({
    where,
    include,
    ...options,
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
