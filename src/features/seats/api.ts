import { factory } from "@/api/factory";
import { authMiddleware } from "@/api/middleware/v0/auth";
import { assignSeats } from "@/features/seats/core";
import { revokeStripeOffer } from "@/features/seats/kajabi";
import { config } from "@/config";
import db from "@/lib/db";
import { logger } from "@/lib/helpers/logger";
import { zValidator as validator } from "@hono/zod-validator";
import { z } from "zod";

const validateMetadata = (metadata: any): Record<string, any> => {
  if (!metadata) {
    return {};
  }
  if (typeof metadata === "object" && metadata !== null) {
    return metadata;
  }
  try {
    return JSON.parse(metadata);
  } catch {
    logger.warning("Could not parse metadata:", metadata);
    return {};
  }
};

const updateSeatMetadata = async (
  id: string,
  data: {
    metadata?: Record<string, any>;
  },
) => {
  // Get current learner
  const seat = await db.seat.findUnique({
    where: { id },
  });

  if (!seat) {
    throw new Error(`Seat with id ${id} not found`);
  }

  let updatedMetadata: Record<string, any> = {};
  if (data.metadata) {
    // Parse current metadata
    const currentMetadata = validateMetadata(seat.metadata);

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
  return await db.seat.update({
    where: { id },
    data: { metadata: updatedMetadata },
    select: {
      id: true,
      metadata: true,
      learner: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      course: {
        select: {
          id: true,
          name: true,
        },
      },
      assignedAt: true,
    },
  });
};

const listHandler = factory.createHandlers(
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
    const { id: courseId } = c.req.valid("param");

    const course = await db.course.findUnique({
      where: {
        id: courseId,
      },
    });

    if (!course) {
      return c.json(
        {
          message: `Course with id ${courseId} not found`,
        },
        404,
      );
    }

    const dbSeats = await db.seat.findMany({
      where: {
        organizationId: c.get("organization").id,
        courseId: courseId,
      },
      select: { id: true, learnerId: true, assignedAt: true },
    });

    const seats = await Promise.all(
      dbSeats.map(async (seat) => {
        if (!seat.learnerId) {
          return {
            id: seat.id,
            learner: null,
            assignedAt: null,
          };
        }

        const learner = await db.learner.findUnique({
          where: {
            id: seat.learnerId,
          },
        });

        return {
          id: seat.id,
          learner: {
            id: learner?.id,
            name: learner?.name,
            email: learner?.email,
          },
          assignedAt: seat.assignedAt,
        };
      }),
    );

    return c.json(seats);
  },
);

const createHandler = factory.createHandlers(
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
  validator(
    "json",
    z
      .union([
        z.object({
          name: z.string(),
          email: z
            .string()
            .email({ message: "Please provide a valid email address" }),
        }),
        z.array(
          z.object({
            name: z.string(),
            email: z
              .string()
              .email({ message: "Please provide a valid email address" }),
          }),
        ),
      ])
      .superRefine((data, ctx) => {
        if (Array.isArray(data)) {
          if (data.length === 0) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: "At least one seat must be assigned",
            });
          }
          const emails = new Set<string>();
          for (const seat of data) {
            if (emails.has(seat.email)) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message:
                  "Duplicate email addresses found, please remove them before continuing",
              });
            }

            emails.add(seat.email);
          }
        }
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
    const { id: courseId } = c.req.valid("param");

    const course = await db.course.findUnique({
      where: {
        id: courseId,
      },
    });
    if (!course) {
      return c.json(
        {
          message: `Course with id ${courseId} not found`,
        },
        404,
      );
    }

    const validated = c.req.valid("json");

    const input = Array.isArray(validated) ? validated : [validated];

    const organization = c.get("organization");
    // Get all organization seats
    const dbSeats = await db.seat.findMany({
      where: {
        organizationId: organization.id,
        courseId: courseId,
      },
    });

    // Check if there are any available seats
    const availableSeats = dbSeats.filter(
      (seat) => !seat.learnerId && !seat.assignedAt,
    );

    if (availableSeats.length <= 0) {
      logger.error(
        `No available seats for ${courseId} for organization id ${organization.id}`,
      );

      return c.json(
        {
          message: `No available seats for course with ${courseId}`,
        },
        400,
      );
    }

    // Get or create learners using upsert for better performance
    const learners = await Promise.all(
      input.map((learner) =>
        db.learner.upsert({
          where: {
            email: learner.email,
            organizationId: organization.id,
          },
          create: {
            name: learner.name,
            email: learner.email,
            organizationId: organization.id,
          },
          update: {
            name: learner.name,
          },
        }),
      ),
    );
    // Learner ids that are already assigned should be removed
    // Check in dbSeats if the learnerId is already assigned
    const seatsToBeAssigned = learners
      .filter(
        (learner) => !dbSeats.some((seat) => seat.learnerId === learner.id),
      )
      .map((learner) => learner.id);

    // Remove emails from input that are already assigned
    if (seatsToBeAssigned.length <= 0) {
      logger.error(`All seats are already assigned for ${courseId}`);
      return c.json({ message: "All seats are already assigned" }, 400);
    }

    if (seatsToBeAssigned.length > availableSeats.length) {
      logger.error(
        `Not enough available seats for ${courseId} for organization id ${organization.id}`,
      );
      return c.json(
        {
          message: "Not enough available seats",
        },
        400,
      );
    }

    // Assign seats
    const assignedSeats = await assignSeats({
      seatsToBeAssigned,
      availableSeats,
      learners,
      course,
    });

    return c.json(assignedSeats);
  },
);

const getOneHandler = factory.createHandlers(
  validator(
    "param",
    z.object({
      id: z.string().regex(/^[0-9a-f]{24}$/),
      seatId: z.string().regex(/^[0-9a-f]{24}$/),
    }),
    (result, c) => {
      if (!result.success) {
        return c.json({ message: "Invalid course id or seat id" }, 400);
      }
    },
  ),
  async (c) => {
    const { id: courseId, seatId } = c.req.valid("param");

    const course = await db.course.findUnique({
      where: {
        id: courseId,
      },
    });

    if (!course) {
      return c.json(
        {
          message: `Course with id ${courseId} not found`,
        },
        404,
      );
    }

    const seat = await db.seat.findFirst({
      where: {
        id: seatId,
        courseId,
        organizationId: c.get("organization").id,
      },
    });

    if (!seat) {
      return c.json(
        {
          message: `Seat with id ${seatId} not found`,
        },
        404,
      );
    }

    if (!seat.learnerId) {
      return c.json({
        id: seat.id,
        learner: null,
        assignedAt: null,
      });
    }

    const learner = await db.learner.findUnique({
      where: {
        id: seat.learnerId,
      },
    });

    return c.json(
      {
        id: seat.id,
        learner: {
          id: learner?.id,
          name: learner?.name,
          email: learner?.email,
        },
        assignedAt: seat.assignedAt,
      },
      200,
    );
  },
);

const updateOneHandler = factory.createHandlers(
  validator(
    "param",
    z.object({
      id: z.string().regex(/^[0-9a-f]{24}$/),
      seatId: z.string().regex(/^[0-9a-f]{24}$/),
    }),
    (result, c) => {
      if (!result.success) {
        return c.json({ message: "Invalid course id or seat id" }, 400);
      }
    },
  ),
  validator(
    "json",
    z.object({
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
    const { metadata } = c.req.valid("json");

    const course = await db.course.findUnique({
      where: {
        id,
      },
    });

    if (!course) {
      return c.json(
        {
          message: `Course with id ${id} not found`,
        },
        404,
      );
    }

    const seat = await db.seat.findUnique({
      where: {
        id: c.req.valid("param").seatId,
        courseId: id,
        organizationId: c.get("organization").id,
      },
    });

    if (!seat) {
      return c.json(
        {
          message: `Seat with id ${c.req.valid("param").seatId} not found`,
        },
        404,
      );
    }

    const updatedSeat = await updateSeatMetadata(seat.id, {
      metadata: metadata || {},
    });

    return c.json(updatedSeat, 200);
  },
);

const deleteOneHandler = factory.createHandlers(
  validator(
    "param",
    z.object({
      id: z.string().regex(/^[0-9a-f]{24}$/),
      seatId: z.string().regex(/^[0-9a-f]{24}$/),
    }),
    (result, c) => {
      if (!result.success) {
        return c.json({ message: "Invalid course id or seat id" }, 400);
      }
    },
  ),
  async (c) => {
    const { id: courseId, seatId } = c.req.valid("param");

    const course = await db.course.findUnique({
      where: {
        id: courseId,
      },
    });

    if (!course) {
      return c.json(
        {
          message: `Course with id ${courseId} not found`,
        },
        404,
      );
    }

    const seat = await db.seat.findFirst({
      where: {
        id: seatId,
        courseId,
        organizationId: c.get("organization").id,
      },
    });

    if (!seat) {
      logger.error(`Seat not found for ${seatId}`);
      return c.json(
        {
          message: `Seat with id ${seatId} not found`,
        },
        404,
      );
    }

    if (!seat.assignedAt || !seat.learnerId) {
      logger.error(`Seat is not assigned`);
      return c.json(
        {
          message: `Seat with id ${seatId} is not assigned`,
        },
        400,
      );
    }

    if (
      seat.assignedAt.getTime() +
        config.seats.gracePeriodHours * 60 * 60 * 1000 <
      Date.now()
    ) {
      logger.error(`Cannot unassign seat after 24 hours for ${seat.id}`);
      return c.json(
        {
          message: `Cannot unassign seat with id ${seatId} after 24 hours`,
        },
        400,
      );
    }

    logger.info(`Revoking seat for ${seat.id} in Kajabi`);

    const learner = await db.learner.findUnique({
      where: {
        id: seat.learnerId,
      },
    });

    if (!learner) {
      logger.error(`Learner not found for ${seat.learnerId}`);
      return c.json(
        {
          message: `Learner with id ${seat.learnerId} not found`,
        },
        404,
      );
    }

    await revokeStripeOffer({
      stripeProductId: course.stripeProductId,
      email: learner.email,
    });

    logger.info(`Seat for ${learner.email} revoked in Kajabi`);

    logger.info(`Unassigning seat for ${seat.id}`);

    const unassignedSeat = await db.seat.update({
      where: {
        id: seat.id,
      },
      data: {
        learnerId: null,
        assignedAt: null,
      },
      select: {
        id: true,
        learner: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        course: {
          select: {
            id: true,
            name: true,
          },
        },
        assignedAt: true,
        metadata: true,
      },
    });

    logger.info(`Seat unassigned for ${seat.id}`);

    if (!unassignedSeat) {
      logger.error("Failed to unassign seat", {
        seatId: seat.id,
        organizationId: c.get("organization").id,
      });
      return c.json(
        {
          message: "An unexpected error occurred. Failed to unassign seat",
        },
        500,
      );
    }

    return c.json(unassignedSeat, 200);
  },
);

const seatsRouter = factory
  .createApp()
  .use(authMiddleware)
  .get("/", ...listHandler)
  .post("/", ...createHandler)
  .get("/:seatId", ...getOneHandler)
  .put("/:seatId", ...updateOneHandler)
  .delete("/:seatId", ...deleteOneHandler);

export { seatsRouter };
