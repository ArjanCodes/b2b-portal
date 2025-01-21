import { authMiddleware } from "@/api/middleware/auth";
import { assignSeatsSchema } from "@/api/schemas/seats";
import { assignSeats, getOrCreateLearners } from "@/api/utils/seats";
import { environment } from "@/config";
import { getCourseById, searchCourses } from "@/lib/crud/courses";
import { getLearnerById } from "@/lib/crud/learners";
import { searchSeats, updateSeatById } from "@/lib/crud/seats";
import db from "@/lib/db";
import { revokeStripeOffer } from "@/lib/kajabi";
import { logger } from "@/lib/logger";
import { zValidator as validator } from "@hono/zod-validator";
import { Organization } from "@prisma/client";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";

type Variables = {
  organization: Organization;
};

const courseRouter = new Hono<{
  Variables: Variables;
}>();

courseRouter.get("/", async (c) => {
  const courses = await searchCourses({
    select: {
      id: true,
      name: true,
      description: true,
      prices: {
        select: {
          stripePriceId: false,
          amount: true,
          currency: true,
        },
      },
      imageUrl: false,
      stripeProductId: false,
      metadata: false,
    },
  });

  return c.json({
    courses: courses || [],
  });
});

courseRouter.get(
  "/:id",
  validator(
    "param",
    z.object({
      id: z.string().regex(/^[0-9a-f]{24}$/),
    }),
  ),
  async (c) => {
    const { id: courseId } = c.req.valid("param");

    const courses = await searchCourses({
      where: {
        id: courseId,
      },
      select: {
        id: true,
        name: true,
        description: true,
        prices: {
          select: {
            stripePriceId: false,
            amount: true,
            currency: true,
          },
        },
        imageUrl: false,
        stripeProductId: false,
        metadata: false,
      },
    });

    return c.json({
      courses: courses || [],
    });
  },
);

courseRouter.use(authMiddleware).get(
  "/:id/seats",
  validator(
    "param",
    z.object({
      id: z.string().regex(/^[0-9a-f]{24}$/),
    }),
  ),
  async (c) => {
    const { id: courseId } = c.req.valid("param");

    const course = await getCourseById(courseId);

    if (!course) {
      throw new HTTPException(404, {
        message: "Course not found",
      });
    }

    const organization = c.get("organization");

    const seats = (await searchSeats(
      {
        organizationId: organization.id,
        courseId: courseId,
      },
      { select: { id: true, learnerId: true, assignedAt: true } },
    )) as any;

    for (const seat of seats) {
      if (!seat.learnerId) {
        seat.learner = null;
        delete seat.learnerId;
        continue;
      }

      const learner = await getLearnerById(seat.learnerId);
      seat.learner = {
        id: learner?.id,
        name: learner?.name,
        email: learner?.email,
      };

      delete seat.learnerId;
    }

    return c.json({
      seats,
    });
  },
);

courseRouter.use(authMiddleware).post(
  "/:id/seats",
  validator(
    "param",
    z.object({
      id: z.string().regex(/^[0-9a-f]{24}$/),
    }),
  ),
  validator("json", assignSeatsSchema),
  async (c) => {
    const { id: courseId } = c.req.valid("param");

    const course = await getCourseById(courseId);
    if (!course) {
      throw new HTTPException(404, {
        message: "Course not found",
      });
    }

    const validated = c.req.valid("json");

    const input = Array.isArray(validated) ? validated : [validated];

    const organization = c.get("organization");
    // Get all organization seats
    const dbSeats = await searchSeats({
      organizationId: organization.id,
      courseId: courseId,
    });

    // Check if there are any available seats
    const availableSeats = dbSeats.filter(
      (seat) => !seat.learnerId && !seat.assignedAt,
    );

    if (availableSeats.length <= 0) {
      logger.error(`No available seats for ${courseId}`);
      throw new HTTPException(400, {
        message: `No available seats for ${courseId}`,
      });
    }

    const learners = await getOrCreateLearners(input, organization.id);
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
      return c.json(
        { error: "All seats are already assigned" },
        { status: 400 },
      );
    }

    if (seatsToBeAssigned.length > availableSeats.length) {
      logger.error(`Not enough available seats for ${courseId}`);
      throw new HTTPException(400, {
        message: "Not enough available seats",
      });
    }

    // Assign seats
    const assignedSeats = await assignSeats({
      seatsToBeAssigned,
      availableSeats,
      learners,
      course,
    });

    return c.json({ assignedSeats: assignedSeats });
  },
);

courseRouter.use(authMiddleware).get(
  "/:id/seats/:seatId",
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

courseRouter.use(authMiddleware).delete(
  "/:id/seats/:seatId",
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

export { courseRouter };
