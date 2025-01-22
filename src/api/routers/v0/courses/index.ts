import { searchCourses } from "@/lib/crud/courses";
import { zValidator as validator } from "@hono/zod-validator";
import { Organization } from "@prisma/client";
import { Hono } from "hono";
import { z } from "zod";
import { seatsRouter } from "./seats";

type Variables = {
  organization: Organization;
};

const courseRouter = new Hono<{
  Variables: Variables;
}>();

courseRouter.get("/", async (c) => {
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

courseRouter.get(
  "/:id",
  validator(
    "param",
    z.object({
      id: z.string().regex(/^[0-9a-f]{24}$/),
    }),
  ),
  async (c) => {
    const { id: courseId } = c.req.valid("param");

    const courses = await searchCourses({
      where: {
        id: courseId,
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
      courses: courses || [],
    });
  },
);

courseRouter.route("/:id/", seatsRouter);

export { courseRouter };
