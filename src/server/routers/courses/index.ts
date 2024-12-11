import { environment } from "@/config";
import { getCourseById, searchCourses } from "@/lib/crud/courses";
import { createLearner, searchLearners } from "@/lib/crud/learners";
import { searchSeats, updateSeatsById } from "@/lib/crud/seats";
import { grantOffer } from "@/lib/kajabi";
import { logger } from "@/lib/logger";
import stripe from "@/lib/stripe";
import { authMiddleware } from "@/server/middleware/auth";
import { assignSeatSchema } from "@/validations/admin/seats";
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
  .post("/:id/seats", validator("json", assignSeatSchema), async (c) => {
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

    // Check learners
    const learners = await searchLearners({
      organizationId: organization.id,
      email: {
        in: input.map((seat) => seat.email),
      },
    });

    if (learners.length < input.length) {
      // Create learners that do not exist
      logger.info(
        `Not all learners exist for ${organization.id}, creating them`,
      );
      const newLearners = input.filter(
        (seat) => !learners.some((learner) => learner.email === seat.email),
      );

      for (const learner of newLearners) {
        const newLearner = await createLearner({
          organizationId: organization.id,
          email: learner.email,
          name: learner.name,
        });

        logger.info(`Created learner ${newLearner.id} for ${organization.id}`);

        learners.push(newLearner);
      }
    }

    const learnerIds = learners.map((learner) => learner.id);

    // Learner ids that are already assigned should be removed
    // Check in dbSeats if the learnerId is already assigned

    const seatsToBeAssigned: string[] = [];

    for (const learnerId of learnerIds) {
      const learnerSeats = dbSeats.filter(
        (seat) => seat.learnerId === learnerId,
      );

      if (learnerSeats.length <= 0) {
        seatsToBeAssigned.push(learnerId);
      }
    }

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
    const updatedSeats = await Promise.all(
      seatsToBeAssigned.map(async (id) => {
        const availableSeat = availableSeats.pop();

        if (!availableSeat) {
          return null;
        }

        const learner = learners.find((learner) => learner.id === id);

        if (!learner) {
          return null;
        }

        if (environment === "production") {
          const stripeProduct = await stripe.products.retrieve(
            course.stripeProductId,
          );

          if (!stripeProduct) {
            logger.error(
              `Stripe product not found for ${course.stripeProductId}`,
            );
            return c.json(
              {
                message: "Stripe product not found",
              },
              {
                status: 404,
              },
            );
          }

          const { activation_id, offer_id } = stripeProduct.metadata;

          if (!activation_id || !offer_id) {
            logger.error(
              `Activation or offer not found for ${course.stripeProductId}`,
            );
            return c.json(
              {
                message: "Activation or offer not found",
              },
              {
                status: 404,
              },
            );
          }

          await grantOffer(offer_id, activation_id, {
            name: learner.name,
            email: learner.email,
          });
        }

        return updateSeatsById([availableSeat.id], {
          learnerId: id,
          assignedAt: new Date(),
        });
      }),
    );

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

courseRouter.use(authMiddleware).post("/:id/seats/:seatId", async (c) => {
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
