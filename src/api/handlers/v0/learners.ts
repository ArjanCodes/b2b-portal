import { factory } from "@/api/factory";
import { getOrCreateLearners } from "@/api/helpers/v0/learners";
import { searchLearners } from "@/lib/crud/learners";
import db from "@/lib/db";
import { zValidator as validator } from "@hono/zod-validator";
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
        seats: {
          select: {
            id: true,
            course: {
              select: {
                id: true,
                name: true,
              },
            },
            assignedAt: true,
          },
        },
        metadata: true,
      },
    },
  );

  return c.json(learners ?? []);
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

    const existingLearner = await db.learner.findFirst({
      where: {
        email,
        organizationId: c.get("organization").id,
      },
    });

    if (existingLearner) {
      return c.json(
        {
          message: `Learner with email ${email} already exists`,
        },
        400,
      );
    }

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
      select: {
        id: true,
        name: true,
        email: true,
        seats: {
          select: {
            id: true,
            course: {
              select: {
                id: true,
                name: true,
              },
            },
            assignedAt: true,
          },
        },
        metadata: true,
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

    return c.json(learner, 200);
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
        seats: {
          select: {
            id: true,
            course: {
              select: {
                id: true,
                name: true,
              },
            },
            assignedAt: true,
          },
        },
        metadata: true,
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

    if ((learner?.seats || []).length > 0) {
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
