import { factory } from "@/api/factory";
import { environment } from "@/config";
import db from "@/lib/db";
import { revokeStripeOffer } from "@/lib/kajabi";
import { logger } from "@/lib/logger";
import { zValidator as validator } from "@hono/zod-validator";
import { z } from "zod";

export const listHandler = factory.createHandlers(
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

export const createHandler = factory.createHandlers(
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
    z.union([
      z.object({
        name: z.string(),
        email: z.string().email(),
      }),
      z.array(
        z.object({
          name: z.string(),
          email: z.string().email(),
        }),
      ),
    ]),
  ),
  async (c) => {
    const { id: courseId } = c.req.valid("param");
    const organization = c.get("organization");
    const jsonInput = c.req.valid("json");
    const inputArray = Array.isArray(jsonInput) ? jsonInput : [jsonInput];

    // 1. Pre-flight checks
    const course = await db.course.findUnique({
      where: { id: courseId },
    });
    if (!course) {
      return c.json({ message: `Course ${courseId} not found` }, 404);
    }

    // 2. Prepare results container
    const results: Array<{
      status: number;
      email: string;
      seatId?: string;
      error?: string;
    }> = [];

    // 3. Process each assignment individually
    for (const item of inputArray) {
      try {
        // Per-item validation
        const validation = z
          .object({
            name: z.string().min(1),
            email: z.string().email(),
          })
          .safeParse(item);

        if (!validation.success) {
          throw new Error(
            "Invalid input: " +
              validation.error.errors.map((e) => e.message).join(", "),
          );
        }

        // Check seat availability
        const availableSeats = await db.seat.findMany({
          where: {
            organizationId: organization.id,
            courseId,
            learnerId: null,
            assignedAt: null,
          },
          take: 1,
        });

        if (availableSeats.length === 0) {
          throw new Error("No available seats");
        }

        // Get or create learner
        const learner = await db.learner.upsert({
          where: {
            email: item.email,
            organizationId: organization.id,
          },
          create: {
            name: item.name,
            email: item.email,
            organizationId: organization.id,
          },
          update: { name: item.name },
        });

        // Check existing assignment
        const existingAssignment = await db.seat.findFirst({
          where: {
            courseId,
            learnerId: learner.id,
          },
        });

        if (existingAssignment) {
          throw new Error("Learner already assigned to this course");
        }

        // Assign seat
        const assignedSeat = await db.seat.update({
          where: { id: availableSeats[0].id },
          data: {
            learnerId: learner.id,
            assignedAt: new Date(),
          },
        });

        results.push({
          status: 201,
          email: item.email,
          seatId: assignedSeat.id,
        });
      } catch (error: any) {
        results.push({
          status: error.message.includes("already assigned")
            ? 409
            : error.message.includes("Invalid input")
              ? 400
              : error.message.includes("No available seats")
                ? 400
                : 500,
          email: item.email,
          error: error.message,
        });
      }
    }

    // 4. Return consolidated results
    return c.json({ results }, 207);
  },
);

export const getOneHandler = factory.createHandlers(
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

export const deleteOneHandler = factory.createHandlers(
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

    if (seat.assignedAt.getTime() + 24 * 60 * 60 * 1000 < Date.now()) {
      logger.error(`Cannot unassign seat after 24 hours for ${seat.id}`);
      return c.json(
        {
          message: `Cannot unassign seat with id ${seatId} after 24 hours`,
        },
        400,
      );
    }

    if (environment === "production") {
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

      await revokeStripeOffer(course, learner);

      logger.info(`Seat for ${learner.email} revoked in Kajabi`);
    }

    logger.info(`Unassigning seat for ${seat.id}`);

    const unassignedSeat = await db.seat.update({
      where: {
        id: seat.id,
      },
      data: {
        learnerId: null,
        assignedAt: null,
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
