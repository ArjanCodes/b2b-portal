import { getCourseById, searchCourses } from "@/lib/crud/courses";
import { searchSeats } from "@/lib/crud/seats";
import { logger } from "@/lib/logger";
import { authMiddleware } from "@/server/middleware/auth";
import { assignSeatsSchema } from "@/server/schemas/seats";
import { assignSeats, getOrCreateLearners } from "@/server/utils/seats";
import { zValidator as validator } from "@hono/zod-validator";
import { Organization } from "@prisma/client";
import { Hono } from "hono";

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

courseRouter.get("/:id", async (c) => {
  const courses = await searchCourses({
    where: {
      id: c.req.param("id"),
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
});

courseRouter.use(authMiddleware).get("/:id/seats", async (c) => {
  const courseId = c.req.param("id");
  if (!courseId) {
    return c.json({ message: "Course ID is required" }, { status: 400 });
  }

  const course = await getCourseById(courseId);

  if (!course) {
    return c.json({ message: "Course not found" }, { status: 404 });
  }

  const organization = c.get("organization");

  const seats = await searchSeats({
    organizationId: organization.id,
    courseId: courseId,
  });

  return c.json({
    seats,
  });
});

courseRouter
  .use(authMiddleware)
  .post("/:id/seats", validator("json", assignSeatsSchema), async (c) => {
    const courseId = c.req.param("id");

    const course = await getCourseById(courseId);
    if (!course) {
      return c.json({ message: "Course not found" }, { status: 404 });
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
      return c.json({ error: "No available seats" }, { status: 400 });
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
      return c.json({ error: "Not enough available seats" }, { status: 400 });
    }

    // Assign seats
    const updatedSeats = await assignSeats({
      seatsToBeAssigned,
      availableSeats,
      learners,
      course,
    });

    return c.json({ updateSeats: updatedSeats });
  });

courseRouter.use(authMiddleware).get("/:id/seats/:seatId", async (c) => {
  const courseId = c.req.param("courseId");
  const seatId = c.req.param("seatId");

  if (!courseId || !seatId) {
    return c.json(
      { message: "Course ID and Seat ID are required" },
      { status: 400 },
    );
  }

  const course = await getCourseById(courseId);

  if (!course) {
    return c.json({ message: "Course not found" }, { status: 404 });
  }

  const organization = c.get("organization");

  const seats = await searchSeats({
    courseId,
    id: seatId,
    organizationId: organization.id,
  });

  if (seats.length === 0) {
    return c.json({ message: "Seat not found" }, { status: 404 });
  }

  const seat = seats[0];

  return c.json({
    seat,
  });
});

courseRouter.use(authMiddleware).delete("/:id/seats/:seatId", async (c) => {
  const courseId = c.req.param("courseId");
  const seatId = c.req.param("seatId");

  if (!courseId || !seatId) {
    return c.json(
      { message: "Course ID and Seat ID are required" },
      { status: 400 },
    );
  }

  const course = await getCourseById(courseId);

  if (!course) {
    return c.json({ message: "Course not found" }, { status: 404 });
  }

  const organization = c.get("organization");

  const seats = await searchSeats({
    courseId,
    id: seatId,
    organizationId: organization.id,
  });

  if (seats.length === 0) {
    return c.json({ message: "Seat not found" }, { status: 404 });
  }

  const seat = seats[0];

  return c.json({
    seat,
  });
});

export { courseRouter };
