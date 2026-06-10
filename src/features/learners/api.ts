import { zValidator as validator } from "@hono/zod-validator";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { factory } from "@/api/factory";
import { authMiddleware } from "@/api/middleware/v0/auth";
import {
  createLearner,
  deleteLearnerById,
  getLearner,
  searchLearners,
  updateLearnerById,
} from "@/features/learners/db";
import { mergeMetadata } from "@/lib/helpers/metadata";

/**
 * The canonical learner shape returned by every public API handler. Defined once
 * so a field change happens in a single place; `satisfies` keeps the literal type
 * so `getLearner`'s generic payload inference (e.g. `learner.seats`) still works.
 */
const learnerApiSelect = {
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
} satisfies Prisma.LearnerSelect;

// Metadata helpers
const updateLearner = async (
  id: string,
  existing: { name: string; email: string; metadata: Prisma.JsonValue },
  patch: { name?: string; email?: string; metadata?: Record<string, unknown> },
) => {
  // Only touch metadata when the request actually sent it. A partial update
  // (e.g. a name-only PUT) carries no `metadata`, so we leave `metadata`
  // `undefined` — Prisma then omits the column from the write rather than
  // overwriting it with `{}` and silently wiping the learner's metadata.
  const metadata =
    patch.metadata !== undefined
      ? (mergeMetadata(
          existing.metadata,
          patch.metadata,
        ) as Prisma.InputJsonValue)
      : undefined;

  return await updateLearnerById(
    id,
    {
      name: patch.name ?? existing.name,
      email: patch.email ?? existing.email,
      metadata,
    },
    { select: learnerApiSelect },
  );
};

// --- handlers (was api/handlers/v0/learners.ts) ---

const listHandler = factory.createHandlers(async (c) => {
  const learners = await searchLearners(
    {
      organizationId: c.get("organization").id,
    },
    { select: learnerApiSelect },
  );

  return c.json(learners ?? []);
});

const createHandler = factory.createHandlers(
  validator(
    "json",
    z.object({
      name: z.string(),
      email: z.email({ error: "Please provide a valid email address" }),
      metadata: z.record(z.string(), z.any()).optional(),
    }),
    (result, c) => {
      if (!result.success) {
        return c.json(
          {
            message: "Invalid request body",
            fields: {
              ...result.error.issues.reduce(
                (acc, issue) => {
                  acc[issue.path.join(".")] = issue.message;
                  return acc;
                },
                {} as Record<string, string>,
              ),
            },
          },
          400,
        );
      }
    },
  ),
  async (c) => {
    const { name, email } = c.req.valid("json");

    const existingLearner = await getLearner({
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

    const learner = await createLearner(
      {
        name,
        email,
        organizationId: c.get("organization").id,
      },
      { select: learnerApiSelect },
    );

    return c.json(learner, 200);
  },
);

const updateHandler = factory.createHandlers(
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
  validator(
    "json",
    z.object({
      name: z.string().optional(),
      email: z
        .email({ error: "Please provide a valid email address" })
        .optional(),
      metadata: z.record(z.string(), z.any()).optional(),
    }),
    (result, c) => {
      if (!result.success) {
        return c.json(
          {
            message: "Invalid request body",
            fields: {
              ...result.error.issues.reduce(
                (acc, issue) => {
                  acc[issue.path.join(".")] = issue.message;
                  return acc;
                },
                {} as Record<string, string>,
              ),
            },
          },
          400,
        );
      }
    },
  ),
  async (c) => {
    const { id } = c.req.valid("param");
    const { name, email, metadata } = c.req.valid("json");

    const learner = await getLearner({
      where: {
        id,
        organizationId: c.get("organization").id,
      },
      select: learnerApiSelect,
    });

    if (!learner) {
      return c.json(
        {
          message: `Learner with id ${id} not found`,
        },
        404,
      );
    }

    const updatedLearner = await updateLearner(id, learner, {
      name,
      email,
      metadata,
    });

    return c.json(updatedLearner, 200);
  },
);

const getOneHandler = factory.createHandlers(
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

    const learner = await getLearner({
      where: {
        id,
        organizationId: c.get("organization").id,
      },
      select: learnerApiSelect,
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

const deleteOneHandler = factory.createHandlers(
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

    const learner = await getLearner({
      where: {
        id,
        organizationId: c.get("organization").id,
      },
      select: learnerApiSelect,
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

    await deleteLearnerById(id);

    return c.json(learner, 200);
  },
);

// --- router (was api/routers/v0/learners.ts) ---

const learnersRouter = factory
  .createApp()
  .use(authMiddleware)
  .get("/", ...listHandler)
  .post("/", ...createHandler)
  .get("/:id", ...getOneHandler)
  .put("/:id", ...updateHandler) // Assuming update uses the same handler as create
  .delete("/:id", ...deleteOneHandler);

export { learnersRouter };
