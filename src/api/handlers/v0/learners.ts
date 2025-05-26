import { factory } from "@/api/factory";
import { getOrCreateLearners } from "@/api/helpers/v0/learners";
import { searchLearners } from "@/lib/crud/learners";
import { searchSeats } from "@/lib/crud/seats";
import db from "@/lib/db";
import { zValidator as validator } from "@hono/zod-validator";
import { Learner } from "@prisma/client";
import { z } from "zod";

export const listHandler = factory.createHandlers(async (c) => {
  const learners = await searchLearners(
    {
      organizationId: c.get("organization").id,
    },
    {
      select: {
        id: true,
        name: true,
        email: true,
      },
    },
  );

  const learnersWithCourses = [] as Array<Learner & { courseIds: string[] }>;
  for (const learner of learners) {
    const seats = await searchSeats({
      organizationId: c.get("organization").id,
      learnerId: learner.id,
    });
    learnersWithCourses.push({
      ...learner,
      courseIds: seats.map((seat) => seat.courseId),
    });
  }

  return c.json(learnersWithCourses ?? []);
});

export const createHandler = factory.createHandlers(
  validator(
    "json",
    z.object({
      name: z.string(),
      email: z
        .string()
        .email({ message: "Please provide a valid email address" }),
    }),
  ),
  async (c) => {
    const { name, email } = c.req.valid("json");
    const learners = await getOrCreateLearners(
      [
        {
          name,
          email,
        },
      ],
      c.get("organization").id,
    );

    return c.json(learners ?? []);
  },
);

export const getOneHandler = factory.createHandlers(
  validator(
    "param",
    z.object({
      id: z.string().regex(/^[0-9a-f]{24}$/),
    }),
    (result, c) => {
      if (!result.success) {
        return c.json({ message: "Invalid learner id" }, 400);
      }
    },
  ),
  async (c) => {
    const { id } = c.req.valid("param");

    const learner = await db.learner.findFirst({
      where: {
        id,
        organizationId: c.get("organization").id,
      },
    });

    if (!learner) {
      return c.json(
        {
          message: `Learner with id ${id} not found`,
        },
        404,
      );
    }

    const seats = await searchSeats({
      organizationId: c.get("organization").id,
      learnerId: id,
    });

    const courseIds = seats.map((seat) => seat.courseId);

    return c.json(
      {
        ...learner,
        courseIds,
      },
      200,
    );
  },
);

export const deleteOneHandler = factory.createHandlers(
  validator(
    "param",
    z.object({
      id: z.string().regex(/^[0-9a-f]{24}$/),
    }),
    (result, c) => {
      if (!result.success) {
        return c.json({ message: "Invalid learner id" }, 400);
      }
    },
  ),
  async (c) => {
    const { id } = c.req.valid("param");

    const learner = await db.learner.findFirst({
      where: {
        id,
        organizationId: c.get("organization").id,
      },
      select: {
        id: true,
        name: true,
        email: true,
      },
    });

    if (!learner) {
      return c.json(
        {
          message: `Learner with id ${id} not found`,
        },
        404,
      );
    }

    const seats = await searchSeats({
      organizationId: c.get("organization").id,
      learnerId: id,
    });

    if (seats.length > 0) {
      return c.json(
        {
          message: `Learner with id ${id} has active seats and cannot be deleted`,
        },
        400,
      );
    }

    await db.learner.delete({
      where: {
        id,
      },
    });

    return c.json(
      {
        ...learner,
        courseIds: [],
      },
      200,
    );
  },
);
