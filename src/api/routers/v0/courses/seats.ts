import { factory } from "@/api/factory";
import { authMiddleware } from "@/api/middleware/auth";
import { environment } from "@/config";
import { getCourseById } from "@/lib/crud/courses";
import { getLearnerById } from "@/lib/crud/learners";
import { searchSeats, updateSeatById } from "@/lib/crud/seats";
import db from "@/lib/db";
import { revokeStripeOffer } from "@/lib/kajabi";
import { logger } from "@/lib/logger";
import { zValidator as validator } from "@hono/zod-validator";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { createHandler, listHandler } from "./seats.handlers";

const seatsRouter = factory.createApp();

seatsRouter.use(authMiddleware).get("/", ...listHandler);

seatsRouter.use(authMiddleware).post("/", ...createHandler);

seatsRouter.use(authMiddleware).get(
  "/:seatId",
  validator(
    "param",
    z.object({
      id: z.string().regex(/^[0-9a-f]{24}$/),
      seatId: z.string().regex(/^[0-9a-f]{24}$/),
    }),
  ),
  async (c) => {
    const { id: courseId, seatId } = c.req.valid("param");

    const course = await getCourseById(courseId);

    if (!course) {
      throw new HTTPException(404, {
        message: "Course not found",
      });
    }

    const organization = c.get("organization");

    const seat = await db.seat.findFirst({
      where: {
        id: seatId,
        courseId,
        organizationId: organization.id,
      },
    });

    if (!seat) {
      throw new HTTPException(404, {
        message: "Seat not found",
      });
    }

    return c.json({
      seat,
    });
  },
);

seatsRouter.use(authMiddleware).delete(
  "/:seatId",
  validator(
    "param",
    z.object({
      id: z.string().regex(/^[0-9a-f]{24}$/),
      seatId: z.string().regex(/^[0-9a-f]{24}$/),
    }),
  ),
  async (c) => {
    const { id: courseId, seatId } = c.req.valid("param");

    const course = await getCourseById(courseId);

    if (!course) {
      throw new HTTPException(404, {
        message: "Course not found",
      });
    }

    const organization = c.get("organization");

    const seats = await searchSeats({
      courseId,
      id: seatId,
      organizationId: organization.id,
    });

    if (seats.length === 0) {
      logger.error(`Seat not found for ${seatId}`);
      throw new HTTPException(404, {
        message: "Seat not found",
      });
    }

    const seat = seats[0];

    if (!seat.assignedAt || !seat.learnerId) {
      logger.error(`Seat is not assigned`);
      throw new HTTPException(400, {
        message: "Seat is not assigned",
      });
    }

    if (seat.assignedAt.getTime() + 24 * 60 * 60 * 1000 < Date.now()) {
      logger.error(`Cannot unassign seat after 24 hours for ${seat.id}`);
      throw new HTTPException(400, {
        message: "Cannot unassign seat after 24 hours",
      });
    }

    if (environment !== "development") {
      logger.info(`Revoking seat for ${seat.id} in Kajabi`);

      const learner = await getLearnerById(seat.learnerId);

      if (!learner) {
        logger.error(`Learner not found for ${seat.learnerId}`);
        throw new HTTPException(404, {
          message: "Learner not found",
        });
      }

      if (!learner.name || !learner.email) {
        logger.error(`Seat is not assigned for ${seat.id}`);
        throw new HTTPException(400, {
          message: "Seat is not assigned",
        });
      }

      await revokeStripeOffer(course, learner);

      logger.info(`Seat for ${learner.email} revoked in Kajabi`);
    }

    const unassignedSeat = await updateSeatById(seat.id, {
      learnerId: null,
      assignedAt: null,
    });

    if (!unassignedSeat) {
      logger.error("Failed to unassign seat", {
        seatId: seat.id,
        organizationId: organization.id,
      });
      throw new HTTPException(500, {
        message: "Failed to unassign seat",
      });
    }

    return c.json({
      unassignedSeat,
    });
  },
);

export { seatsRouter };
