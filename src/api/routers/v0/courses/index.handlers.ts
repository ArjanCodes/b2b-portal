import { factory } from "@/api/factory";
import { searchCourses } from "@/lib/crud/courses";
import { zValidator as validator } from "@hono/zod-validator";
import { z } from "zod";

export const listHandler = factory.createHandlers(async (c) => {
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
});

export const getOneHandler = factory.createHandlers(
  validator(
    "param",
    z.object({
      id: z.string().regex(/^[0-9a-f]{24}$/),
    }),
    (result, c) => {
      if (!result.success) {
        return c.json({ message: "Invalid course id" }, 400);
      }
    },
  ),
  async (c) => {
    const { id } = c.req.valid("param");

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

    const course = courses[0] || null;

    if (!course) {
      return c.json(
        {
          message: `Course with id ${id} not found`,
        },
        404,
      );
    }

    return c.json(
      {
        course: course,
      },
      200,
    );
  },
);
