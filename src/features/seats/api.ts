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
import { getCourseById } from "@/features/courses/db";
import { getLearnerById } from "@/features/learners/db";
import { assignSeatsToCourse, unassignSeat } from "@/features/seats/core";
import {
  getSeat,
  getSeatById,
  searchSeats,
  updateSeatById,
} from "@/features/seats/db";
import {
  SeatAssignBodySchema,
  SeatAssignResultSchema,
  SeatDetailSchema,
  SeatItemParamsSchema,
  SeatListParamsSchema,
  SeatSchema,
  SeatUpdateSchema,
} from "@/features/seats/schema";
import { mergeMetadata } from "@/lib/helpers/metadata";

/**
 * The single localized cast where Prisma's free-form `JsonValue` metadata meets
 * the strict `SeatDetail` response schema; only `metadata` is narrowed to the
 * documented record, everything else stays type-checked against the `select`.
 */
const withSeatMetadata = <T extends { metadata: Prisma.JsonValue }>(
  seat: T,
) => ({
  ...seat,
  metadata: seat.metadata as Record<string, unknown> | null,
});

const updateSeatMetadata = async (
  id: string,
  data: {
    metadata?: Record<string, unknown>;
  },
) => {
  const seat = await getSeatById(id);

  if (!seat) {
    throw new Error(`Seat with id ${id} not found`);
  }

  const updatedMetadata = data.metadata
    ? mergeMetadata(seat.metadata, data.metadata)
    : {};

  return await updateSeatById(
    id,
    { metadata: updatedMetadata as Prisma.InputJsonValue },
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

const listRoute = createRoute({
  method: "get",
  path: "/",
  tags: ["Seats"],
  summary: "Get seats",
  description: "Retrieves the seats for a course in your organization.",
  request: { params: SeatListParamsSchema },
  responses: {
    200: {
      description: "A list of seats",
      content: { "application/json": { schema: SeatSchema.array() } },
    },
    400: {
      description: "Invalid course id",
      content: { "application/json": { schema: ValidationErrorSchema } },
    },
    404: {
      description: "Course not found",
      content: { "application/json": { schema: ErrorSchema } },
    },
  },
});

const createRoute_ = createRoute({
  method: "post",
  path: "/",
  tags: ["Seats"],
  summary: "Assign seats",
  description:
    "Assigns one or more seats for a course to learners in your organization.",
  request: {
    params: SeatListParamsSchema,
    body: {
      description: "The learner or learners to assign seats to",
      content: { "application/json": { schema: SeatAssignBodySchema } },
    },
  },
  responses: {
    200: {
      description: "Seats assigned successfully",
      content: { "application/json": { schema: SeatAssignResultSchema } },
    },
    400: {
      description: "Invalid request body",
      content: { "application/json": { schema: ValidationErrorSchema } },
    },
    401: unauthorizedResponse,
    404: {
      description: "Course not found",
      content: { "application/json": { schema: ErrorSchema } },
    },
  },
});

const getOneRoute = createRoute({
  method: "get",
  path: "/{seatId}",
  tags: ["Seats"],
  summary: "Get a single seat",
  description: "Retrieves a single seat by its id.",
  request: { params: SeatItemParamsSchema },
  responses: {
    200: {
      description: "A single seat",
      content: { "application/json": { schema: SeatSchema } },
    },
    400: {
      description: "Invalid course id or seat id",
      content: { "application/json": { schema: ValidationErrorSchema } },
    },
    401: unauthorizedResponse,
    404: {
      description: "Course or seat not found",
      content: { "application/json": { schema: ErrorSchema } },
    },
  },
});

const updateRoute = createRoute({
  method: "put",
  path: "/{seatId}",
  tags: ["Seats"],
  summary: "Update a seat",
  description: "Updates a seat's metadata.",
  request: {
    params: SeatItemParamsSchema,
    body: {
      description: "The seat fields to update",
      content: { "application/json": { schema: SeatUpdateSchema } },
    },
  },
  responses: {
    200: {
      description: "Seat updated successfully",
      content: { "application/json": { schema: SeatDetailSchema } },
    },
    400: {
      description: "Invalid request body or seat id",
      content: { "application/json": { schema: ValidationErrorSchema } },
    },
    401: unauthorizedResponse,
    404: {
      description: "Course or seat not found",
      content: { "application/json": { schema: ErrorSchema } },
    },
  },
});

const deleteRoute = createRoute({
  method: "delete",
  path: "/{seatId}",
  tags: ["Seats"],
  summary: "Unassign a seat",
  description: "Unassigns a seat from its learner.",
  request: { params: SeatItemParamsSchema },
  responses: {
    200: {
      description: "Seat unassigned successfully",
      content: { "application/json": { schema: SeatDetailSchema } },
    },
    400: {
      description: "Invalid seat id or seat cannot be unassigned",
      content: { "application/json": { schema: ValidationErrorSchema } },
    },
    401: unauthorizedResponse,
    404: {
      description: "Course, seat, or learner not found",
      content: { "application/json": { schema: ErrorSchema } },
    },
  },
});

const seatsRouter = new OpenAPIHono<Env>();

seatsRouter.use(authMiddleware);

seatsRouter
  .openapi(listRoute, async (c) => {
    const { id: courseId } = c.req.valid("param");

    const course = await getCourseById(courseId);

    if (!course) {
      throw new HTTPException(404, {
        message: `Course with id ${courseId} not found`,
      });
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

        if (!learner) {
          return {
            id: seat.id,
            learner: null,
            assignedAt: null,
          };
        }

        return {
          id: seat.id,
          learner: {
            id: learner.id,
            name: learner.name,
            email: learner.email,
          },
          assignedAt: seat.assignedAt,
        };
      }),
    );

    return c.json(seats, 200);
  })
  .openapi(createRoute_, async (c) => {
    const { id: courseId } = c.req.valid("param");

    const validated = c.req.valid("json");
    const input = Array.isArray(validated) ? validated : [validated];

    const { seats } = await assignSeatsToCourse({
      organizationId: c.get("organization").id,
      courseId,
      learners: input,
    });

    return c.json(seats, 200);
  })
  .openapi(getOneRoute, async (c) => {
    const { id: courseId, seatId } = c.req.valid("param");

    const course = await getCourseById(courseId);

    if (!course) {
      throw new HTTPException(404, {
        message: `Course with id ${courseId} not found`,
      });
    }

    const seat = await getSeat({
      id: seatId,
      courseId,
      organizationId: c.get("organization").id,
    });

    if (!seat) {
      throw new HTTPException(404, {
        message: `Seat with id ${seatId} not found`,
      });
    }

    if (!seat.learnerId) {
      return c.json(
        {
          id: seat.id,
          learner: null,
          assignedAt: null,
        },
        200,
      );
    }

    const learner = await getLearnerById(seat.learnerId);

    if (!learner) {
      return c.json(
        {
          id: seat.id,
          learner: null,
          assignedAt: null,
        },
        200,
      );
    }

    return c.json(
      {
        id: seat.id,
        learner: {
          id: learner.id,
          name: learner.name,
          email: learner.email,
        },
        assignedAt: seat.assignedAt,
      },
      200,
    );
  })
  .openapi(updateRoute, async (c) => {
    const { id, seatId } = c.req.valid("param");
    const { metadata } = c.req.valid("json");

    const course = await getCourseById(id);

    if (!course) {
      throw new HTTPException(404, {
        message: `Course with id ${id} not found`,
      });
    }

    const seat = await getSeat({
      id: seatId,
      courseId: id,
      organizationId: c.get("organization").id,
    });

    if (!seat) {
      throw new HTTPException(404, {
        message: `Seat with id ${seatId} not found`,
      });
    }

    const updatedSeat = await updateSeatMetadata(seat.id, {
      metadata: metadata || {},
    });

    return c.json(withSeatMetadata(updatedSeat), 200);
  })
  .openapi(deleteRoute, async (c) => {
    const { id: courseId, seatId } = c.req.valid("param");

    const unassignedSeat = await unassignSeat({
      organizationId: c.get("organization").id,
      courseId,
      seatId,
    });

    return c.json(withSeatMetadata(unassignedSeat), 200);
  });

export { seatsRouter };
