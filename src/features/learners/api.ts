import { factory } from "@/api/factory";
import { authMiddleware } from "@/api/middleware/v0/auth";
import {
  createLearner,
  deleteLearnerById,
  getLearner,
  getLearnerById,
  searchLearners,
  updateLearnerById,
} from "@/features/learners/db";
import { logger } from "@/lib/helpers/logger";
import { zValidator as validator } from "@hono/zod-validator";
import { Prisma } from "@prisma/client";
import { z } from "zod";

// --- helpers (was api/helpers/v0/learners.ts) ---

const getOrCreateLearners = async (
  input: { name: string; email: string }[],
  organizationId: string,
) => {
  const learners = await searchLearners(
    {
      organizationId: organizationId,
      email: {
        in: input.map((seat) => seat.email),
      },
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

  if (learners.length < input.length) {
    // Create learners that do not exist
    logger.info(`Not all learners exist for ${organizationId}, creating them`);
    const newLearners = input.filter(
      (seat) => !learners.some((learner) => learner.email === seat.email),
    );

    for (const learner of newLearners) {
      const newLearner = await createLearner(
        {
          organizationId: organizationId,
          email: learner.email,
          name: learner.name,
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
      logger.info(`Created learner ${newLearner.id} for ${organizationId}`);
      learners.push(newLearner);
    }
  }

  return learners;
};

// Metadata helpers
const validateMetadata = (metadata: unknown): Record<string, unknown> => {
  if (!metadata) {
    return {};
  }
  if (
    typeof metadata === "object" &&
    metadata !== null &&
    !Array.isArray(metadata)
  ) {
    return metadata as Record<string, unknown>;
  }
  if (typeof metadata === "string") {
    try {
      const parsed = JSON.parse(metadata);
      if (
        typeof parsed === "object" &&
        parsed !== null &&
        !Array.isArray(parsed)
      ) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      logger.warning("Could not parse metadata:", metadata);
      return {};
    }
  }
  return {};
};

const updateLearner = async (
  id: string,
  data: Prisma.XOR<
    Prisma.LearnerUpdateInput,
    Prisma.LearnerUncheckedUpdateInput
  >,
) => {
  // Get current learner
  const learner = await getLearnerById(id);

  if (!learner) {
    throw new Error(`Learner with id ${id} not found`);
  }

  let updatedMetadata: Record<string, unknown> = {};
  if (data.metadata) {
    // Parse current metadata
    const currentMetadata = validateMetadata(learner.metadata);

    // Update metadata: unset keys with value null, update the rest
    updatedMetadata = { ...currentMetadata };
    for (const [key, value] of Object.entries(data.metadata)) {
      if (value === null || value === undefined) {
        delete updatedMetadata[key];
      } else {
        updatedMetadata[key] = value;
      }
    }
  }

  // Update learner with new metadata
  return await updateLearnerById(
    id,
    {
      name: data.name ?? learner.name,
      email: data.email ?? learner.email,
      metadata: updatedMetadata as Prisma.InputJsonValue,
    },
    {
      select: {
        id: true,
        name: true,
        email: true,
        metadata: true,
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
      },
    },
  );
};

// --- handlers (was api/handlers/v0/learners.ts) ---

const listHandler = factory.createHandlers(async (c) => {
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

const createHandler = factory.createHandlers(
  validator(
    "json",
    z.object({
      name: z.string(),
      email: z
        .string()
        .email({ message: "Please provide a valid email address" }),
      metadata: z.record(z.any()).optional(),
    }),
    (result, c) => {
      if (!result.success) {
        return c.json(
          {
            message: "Invalid request body",
            fields: {
              ...result.error.issues.reduce((acc, issue) => {
                acc[issue.path.join(".")] = issue.message;
                return acc;
              }, {}),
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
        .string()
        .email({ message: "Please provide a valid email address" })
        .optional(),
      metadata: z.record(z.any()).optional(),
    }),
    (result, c) => {
      if (!result.success) {
        return c.json(
          {
            message: "Invalid request body",
            fields: {
              ...result.error.issues.reduce((acc, issue) => {
                acc[issue.path.join(".")] = issue.message;
                return acc;
              }, {}),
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

    const updatedLearner = await updateLearner(id, {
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
