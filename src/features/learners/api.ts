import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import type { Prisma } from "@prisma/client";
import { HTTPException } from "hono/http-exception";
import {
  ErrorSchema,
  unauthorizedResponse,
  ValidationErrorSchema,
} from "@/api/errors";
import { authMiddleware } from "@/api/middleware/v0/auth";
import type { Env } from "@/api/types";
import {
  createLearner,
  deleteLearnerById,
  getLearner,
  searchLearners,
  updateLearnerById,
} from "@/features/learners/db";
import {
  LearnerCreateSchema,
  LearnerIdParamSchema,
  LearnerSchema,
  LearnerUpdateSchema,
} from "@/features/learners/schema";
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

/**
 * The single localized cast where Prisma's free-form `JsonValue` metadata meets
 * the strict response schema. Everything else stays type-checked against the
 * `select`; only `metadata` is narrowed to the documented record.
 */
const withMetadata = <T extends { metadata: Prisma.JsonValue | null }>(
  row: T,
) => ({ ...row, metadata: row.metadata as Record<string, unknown> | null });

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

const listRoute = createRoute({
  method: "get",
  path: "/",
  tags: ["Learners"],
  summary: "Get learners",
  description: "Retrieves the learners in your organization.",
  responses: {
    200: {
      description: "A list of learners",
      content: { "application/json": { schema: LearnerSchema.array() } },
    },
    401: unauthorizedResponse,
  },
});

const createLearnerRoute = createRoute({
  method: "post",
  path: "/",
  tags: ["Learners"],
  summary: "Create a learner",
  description: "Creates a learner in your organization.",
  request: {
    body: {
      description: "Learner to be created",
      content: { "application/json": { schema: LearnerCreateSchema } },
    },
  },
  responses: {
    200: {
      description: "Learner created successfully",
      content: { "application/json": { schema: LearnerSchema } },
    },
    400: {
      description: "Invalid request body or learner already exists",
      content: { "application/json": { schema: ValidationErrorSchema } },
    },
    401: unauthorizedResponse,
  },
});

const getOneRoute = createRoute({
  method: "get",
  path: "/{id}",
  tags: ["Learners"],
  summary: "Get a single learner",
  description: "Retrieves a single learner by its id.",
  request: { params: LearnerIdParamSchema },
  responses: {
    200: {
      description: "A single learner",
      content: { "application/json": { schema: LearnerSchema } },
    },
    400: {
      description: "Invalid learner id",
      content: { "application/json": { schema: ValidationErrorSchema } },
    },
    401: unauthorizedResponse,
    404: {
      description: "Learner not found",
      content: { "application/json": { schema: ErrorSchema } },
    },
  },
});

const updateRoute = createRoute({
  method: "put",
  path: "/{id}",
  tags: ["Learners"],
  summary: "Update a learner",
  description: "Updates a learner in your organization.",
  request: {
    params: LearnerIdParamSchema,
    body: {
      description: "Learner fields to be updated",
      content: { "application/json": { schema: LearnerUpdateSchema } },
    },
  },
  responses: {
    200: {
      description: "Learner updated successfully",
      content: { "application/json": { schema: LearnerSchema } },
    },
    400: {
      description: "Invalid request body or learner id",
      content: { "application/json": { schema: ValidationErrorSchema } },
    },
    401: unauthorizedResponse,
    404: {
      description: "Learner not found",
      content: { "application/json": { schema: ErrorSchema } },
    },
  },
});

const deleteRoute = createRoute({
  method: "delete",
  path: "/{id}",
  tags: ["Learners"],
  summary: "Delete a learner",
  description:
    "Deletes a learner from your organization. Learners with assigned seats cannot be deleted.",
  request: { params: LearnerIdParamSchema },
  responses: {
    200: {
      description: "Learner deleted successfully",
      content: { "application/json": { schema: LearnerSchema } },
    },
    400: {
      description: "Invalid learner id or learner has active seats",
      content: { "application/json": { schema: ValidationErrorSchema } },
    },
    401: unauthorizedResponse,
    404: {
      description: "Learner not found",
      content: { "application/json": { schema: ErrorSchema } },
    },
  },
});

const learnersRouter = new OpenAPIHono<Env>();

learnersRouter.use(authMiddleware);

learnersRouter
  .openapi(listRoute, async (c) => {
    const learners = await searchLearners(
      { organizationId: c.get("organization").id },
      { select: learnerApiSelect },
    );

    return c.json((learners ?? []).map(withMetadata), 200);
  })
  .openapi(createLearnerRoute, async (c) => {
    const { name, email } = c.req.valid("json");

    const existingLearner = await getLearner({
      where: { email, organizationId: c.get("organization").id },
    });

    if (existingLearner) {
      throw new HTTPException(400, {
        message: `Learner with email ${email} already exists`,
      });
    }

    const learner = await createLearner(
      { name, email, organizationId: c.get("organization").id },
      { select: learnerApiSelect },
    );

    return c.json(withMetadata(learner), 200);
  })
  .openapi(getOneRoute, async (c) => {
    const { id } = c.req.valid("param");

    const learner = await getLearner({
      where: { id, organizationId: c.get("organization").id },
      select: learnerApiSelect,
    });

    if (!learner) {
      throw new HTTPException(404, {
        message: `Learner with id ${id} not found`,
      });
    }

    return c.json(withMetadata(learner), 200);
  })
  .openapi(updateRoute, async (c) => {
    const { id } = c.req.valid("param");
    const { name, email, metadata } = c.req.valid("json");

    const learner = await getLearner({
      where: { id, organizationId: c.get("organization").id },
      select: learnerApiSelect,
    });

    if (!learner) {
      throw new HTTPException(404, {
        message: `Learner with id ${id} not found`,
      });
    }

    const updatedLearner = await updateLearner(id, learner, {
      name,
      email,
      metadata,
    });

    return c.json(withMetadata(updatedLearner), 200);
  })
  .openapi(deleteRoute, async (c) => {
    const { id } = c.req.valid("param");

    const learner = await getLearner({
      where: { id, organizationId: c.get("organization").id },
      select: learnerApiSelect,
    });

    if (!learner) {
      throw new HTTPException(404, {
        message: `Learner with id ${id} not found`,
      });
    }

    if ((learner.seats ?? []).length > 0) {
      throw new HTTPException(400, {
        message: `Learner with id ${id} has active seats and cannot be deleted`,
      });
    }

    await deleteLearnerById(id);

    return c.json(withMetadata(learner), 200);
  });

export { learnersRouter };
