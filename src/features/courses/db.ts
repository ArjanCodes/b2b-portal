import { Prisma } from "@prisma/client";
import db from "@/lib/db";

export const courseApiSelect = Prisma.validator<Prisma.CourseSelect>()({
  id: true,
  name: true,
  description: true,
  prices: { select: { amount: true, currency: true } },
});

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

export const getCoursesByStripeIds = async (stripeProductIds: string[]) => {
  return db.course.findMany({
    where: { stripeProductId: { in: stripeProductIds } },
    select: { id: true, stripeProductId: true },
  });
};

export const getCourses = async () => {
  return db.course.findMany({
    orderBy: { name: "asc" },
  });
};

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
      _count: {
        select: {
          seats: {
            where: {
              organizationId,
              assignedAt: null,
              learnerId: null,
            },
          },
        },
      },
    },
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
