import { factory } from "@/api/factory";
import { authMiddleware } from "@/api/middleware/v0/auth";
import { getCourseById } from "@/features/courses/db";
import { getLearnerById } from "@/features/learners/db";
import {
  assignSeatsToCourse,
  SeatAssignmentError,
  SeatUnassignmentError,
  unassignSeat,
} from "@/features/seats/core";
import { getSeat, getSeatById, searchSeats, updateSeatById } from "@/features/seats/db";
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
  const seat = await getSeatById(id);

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
  return await updateSeatById(
    id,
    { metadata: updatedMetadata },
    {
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
    },
  );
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

    const course = await getCourseById(courseId);

    if (!course) {
      return c.json(
        {
          message: `Course with id ${courseId} not found`,
        },
        404,
      );
    }

    const dbSeats = await searchSeats(
      {
        organizationId: c.get("organization").id,
        courseId: courseId,
      },
      { select: { id: true, learnerId: true, assignedAt: true } },
    );

    const seats = await Promise.all(
      dbSeats.map(async (seat) => {
        if (!seat.learnerId) {
          return {
            id: seat.id,
            learner: null,
            assignedAt: null,
          };
        }

        const learner = await getLearnerById(seat.learnerId);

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

    const validated = c.req.valid("json");
    const input = Array.isArray(validated) ? validated : [validated];

    try {
      const assignedSeats = await assignSeatsToCourse({
        organizationId: c.get("organization").id,
        courseId,
        learners: input,
      });

      return c.json(assignedSeats);
    } catch (error) {
      if (error instanceof SeatAssignmentError) {
        return c.json(
          { message: error.message },
          error.reason === "course_not_found" ? 404 : 400,
        );
      }
      throw error;
    }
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

    const course = await getCourseById(courseId);

    if (!course) {
      return c.json(
        {
          message: `Course with id ${courseId} not found`,
        },
        404,
      );
    }

    const seat = await getSeat({
      id: seatId,
      courseId,
      organizationId: c.get("organization").id,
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

    const learner = await getLearnerById(seat.learnerId);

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

    const course = await getCourseById(id);

    if (!course) {
      return c.json(
        {
          message: `Course with id ${id} not found`,
        },
        404,
      );
    }

    const seat = await getSeat({
      id: c.req.valid("param").seatId,
      courseId: id,
      organizationId: c.get("organization").id,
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

    try {
      const unassignedSeat = await unassignSeat({
        organizationId: c.get("organization").id,
        courseId,
        seatId,
      });

      return c.json(unassignedSeat, 200);
    } catch (error) {
      if (error instanceof SeatUnassignmentError) {
        return c.json({ message: error.message }, unassignErrorStatus(error));
      }
      throw error;
    }
  },
);

/**
 * Maps a seat-unassignment failure reason to the HTTP status the public API
 * returns. The reason→status decision is the HTTP adapter's job; `core` only
 * knows the reason.
 */
const unassignErrorStatus = (error: SeatUnassignmentError) => {
  switch (error.reason) {
    case "course_not_found":
    case "seat_not_found":
    case "learner_not_found":
      return 404;
    case "not_assigned":
    case "grace_period_expired":
      return 400;
    case "failed":
      return 500;
  }
};

const seatsRouter = factory
  .createApp()
  .use(authMiddleware)
  .get("/", ...listHandler)
  .post("/", ...createHandler)
  .get("/:seatId", ...getOneHandler)
  .put("/:seatId", ...updateOneHandler)
  .delete("/:seatId", ...deleteOneHandler);

export { seatsRouter };
