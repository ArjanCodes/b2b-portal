import { Prisma } from "@prisma/client";
import db from "@/lib/db";

/**
 * The course shape the public API's `CourseSchema` documents; the strict
 * schema turns any divergence into a compile error.
 */
export const courseApiSelect = Prisma.validator<Prisma.CourseSelect>()({
  id: true,
  name: true,
  description: true,
  prices: { select: { amount: true, currency: true } },
});

export type CourseApiPayload = Prisma.CourseGetPayload<{
  select: typeof courseApiSelect;
}>;

export const getCourseById = async (id: string) => {
  return db.course.findUnique({
    where: { id },
  });
};

export const getCourseByStripeId = async (stripeProductId: string) => {
  return db.course.findUnique({
    where: { stripeProductId },
  });
};

export const getCourses = async () => {
  return db.course.findMany({
    orderBy: { name: "asc" },
  });
};

/** Fetches the given courses, most-seated first. */
export const getCoursesByIds = async (ids: string[]) => {
  return db.course.findMany({
    where: { id: { in: ids } },
    orderBy: { seats: { _count: "desc" } },
  });
};

export const getCoursesForApi = async () => {
  return db.course.findMany({
    select: courseApiSelect,
  });
};

export const getCourseForApi = async (id: string) => {
  return db.course.findUnique({
    where: { id },
    select: courseApiSelect,
  });
};

/**
 * All courses with the organization's unassigned seats pre-filtered into
 * `seats`, so `seats.length` is the org's remaining seat count per course.
 */
export const getCoursesWithAvailableSeats = async (organizationId: string) => {
  return db.course.findMany({
    select: {
      id: true,
      metadata: true,
      name: true,
      description: true,
      imageUrl: true,
      archived: true,
      prices: true,
      seats: {
        where: {
          organizationId,
          assignedAt: null,
          learnerId: null,
        },
      },
    },
  });
};

export const createCourse = async (data: Prisma.CourseCreateInput) => {
  return db.course.create({
    data,
  });
};

export const updateCourseById = async (
  id: string,
  data: Prisma.XOR<Prisma.CourseUpdateInput, Prisma.CourseUncheckedUpdateInput>,
) => {
  return db.course.update({
    where: { id },
    data,
  });
};

export const deleteCourseById = async (id: string) => {
  return db.course.delete({
    where: { id },
  });
};
