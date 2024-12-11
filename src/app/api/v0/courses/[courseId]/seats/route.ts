import { environment } from "@/config";
import { validateSession } from "@/lib/auth/session";
import { getCourseById } from "@/lib/crud/courses";
import { createLearner, searchLearners } from "@/lib/crud/learners";
import { searchSeats, updateSeatsById } from "@/lib/crud/seats";
import { grantOffer } from "@/lib/kajabi";
import { logger } from "@/lib/logger";
import stripe from "@/lib/stripe";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

export async function GET(
  request: NextRequest,
  { params }: { params: { courseId: string } },
) {
  const organization = await validateSession(request);

  if (!organization) {
    logger.error(`Organization not found`);
    return NextResponse.json(
      {
        error: "Unauthorized",
      },
      {
        status: 401,
        statusText: "Unauthorized",
      },
    );
  }

  const course = await getCourseById(params.courseId);

  if (!course) {
    logger.error(`Course not found for ${params.courseId}`);
    return NextResponse.json(
      {
        error: "Not found",
      },
      {
        status: 404,
        statusText: "Not found",
      },
    );
  }

  const seats = await searchSeats({
    organizationId: organization.id,
    courseId: params.courseId,
  });

  logger.info(`${seats.length || 0} seats found for ${params.courseId}`);

  return NextResponse.json({
    seats,
  });
}

export async function POST(
  request: NextRequest,
  { params }: { params: { courseId: string } },
) {
  const organization = await validateSession(request);

  if (!organization) {
    logger.error(`Organization not found`);
    return NextResponse.json(
      {
        error: "Unauthorized",
      },
      {
        status: 401,
        statusText: "Unauthorized",
      },
    );
  }

  const course = await getCourseById(params.courseId);

  if (!course) {
    logger.error(`Course not found for ${params.courseId}`);
    return NextResponse.json(
      {
        error: "Not found",
      },
      {
        status: 404,
        statusText: "Not found",
      },
    );
  }

  const body = await request.json();

  const validationResponse = assignSeatSchema.safeParse(body);

  if (!validationResponse.success) {
    logger.error(validationResponse.error.format()._errors.toString());
    return NextResponse.json(
      {
        error: validationResponse.error.format()._errors[0],
      },
      {
        status: 400,
      },
    );
  }

  // If the data is an array, use it as is, otherwise wrap it in an array
  const input = Array.isArray(validationResponse.data)
    ? validationResponse.data
    : [validationResponse.data];

  // Get all organization seats
  const dbSeats = await searchSeats({
    organizationId: organization.id,
    courseId: params.courseId,
  });

  // Check if there are any available seats
  const availableSeats = dbSeats.filter(
    (seat) => !seat.learnerId && !seat.assignedAt,
  );

  if (availableSeats.length <= 0) {
    logger.error(`No available seats for ${params.courseId}`);
    return NextResponse.json(
      {
        error: "No available seats",
      },
      {
        status: 400,
      },
    );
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
    logger.info(`Not all learners exist for ${organization.id}, creating them`);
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
    const learnerSeats = dbSeats.filter((seat) => seat.learnerId === learnerId);

    if (learnerSeats.length <= 0) {
      seatsToBeAssigned.push(learnerId);
    }
  }

  // Remove emails from input that are already assigned
  if (seatsToBeAssigned.length <= 0) {
    logger.error(`All seats are already assigned for ${params.courseId}`);
    return NextResponse.json(
      {
        error: "All seats are already assigned",
      },
      {
        status: 400,
      },
    );
  }

  if (seatsToBeAssigned.length > availableSeats.length) {
    logger.error(`Not enough available seats for ${params.courseId}`);
    return NextResponse.json(
      {
        error: "Not enough available seats",
      },
      {
        status: 400,
      },
    );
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
          return NextResponse.json(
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
          return NextResponse.json(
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

  return NextResponse.json({ updatedSeats });
}

// Schemas used for input validation
const assignSeatSchema = z
  .union([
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
  });
