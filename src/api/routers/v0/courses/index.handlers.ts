import { searchCourses } from "@/lib/crud/courses";
import { Context } from "hono";

export const list = async (c: Context) => {
  const courses = await searchCourses({
    select: {
      id: true,
      name: true,
      description: true,
      prices: {
        select: {
          stripePriceId: false,
          amount: true,
          currency: true,
        },
      },
      imageUrl: false,
      stripeProductId: false,
      metadata: false,
    },
  });

  return c.json({
    courses: courses || [],
  });
};

export const getOne = async (c: Context<any, any, any>) => {
  const { id } = c.req.param();

  const courses = await searchCourses({
    where: {
      id,
    },
    select: {
      id: true,
      name: true,
      description: true,
      prices: {
        select: {
          stripePriceId: false,
          amount: true,
          currency: true,
        },
      },
      imageUrl: false,
      stripeProductId: false,
      metadata: false,
    },
  });

  return c.json({
    course: courses[0] || null,
  });
};
