import { environment } from "@/config";
import { validateSession } from "@/lib/auth/session";
import { getCourseById } from "@/lib/crud/courses";
import { getLearnerById } from "@/lib/crud/learners";
import { searchSeats, updateSeatById } from "@/lib/crud/seats";
import { revokeOffer } from "@/lib/kajabi";
import { logger } from "@/lib/logger";
import stripe from "@/lib/stripe";
import { NextResponse, type NextRequest } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: { courseId: string; seatId: string } },
) {
  const organization = await validateSession(request);

  if (!organization) {
    logger.error("Organization not found");
    return NextResponse.json(
      {
        message: "Unauthorized",
      },
      {
        status: 401,
      },
    );
  }

  const { courseId, seatId } = params;

  const course = await getCourseById(courseId);

  if (!course) {
    logger.error(`Course not found for ${courseId}`);
    return NextResponse.json(
      {
        message: "Course not found",
      },
      {
        status: 404,
      },
    );
  }

  const seats = await searchSeats(
    {
      courseId,
      id: seatId,
      organizationId: organization.id,
    },
    {
      take: 1,
    },
  );

  if (seats.length === 0) {
    logger.error(`Seat not found for ${seatId}`);
    return NextResponse.json(
      {
        message: "Seat not found",
      },
      {
        status: 404,
      },
    );
  }

  return NextResponse.json({
    seat: seats[0],
  });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { courseId: string; seatId: string } },
) {
  const organization = await validateSession(request);

  if (!organization) {
    logger.error("Organization not found");
    return NextResponse.json(
      {
        message: "Unauthorized",
      },
      {
        status: 401,
      },
    );
  }

  const { courseId, seatId } = params;

  const course = await getCourseById(courseId);

  if (!course) {
    logger.error(`Course not found for ${courseId}`);
    return NextResponse.json(
      {
        message: "Course not found",
      },
      {
        status: 404,
      },
    );
  }

  const seats = await searchSeats({
    courseId,
    id: seatId,
    organizationId: organization.id,
  });

  if (seats.length === 0) {
    logger.error(`Seat not found for ${seatId}`);
    return NextResponse.json(
      {
        message: "Seat not found",
      },
      {
        status: 404,
      },
    );
  }

  const seat = seats[0];

  if (!seat.assignedAt || !seat.learnerId) {
    logger.error(`Seat is not assigned`);
    return NextResponse.json(
      {
        message: "Seat is not assigned",
      },
      {
        status: 400,
      },
    );
  }

  if (seat.assignedAt.getTime() + 24 * 60 * 60 * 1000 < Date.now()) {
    logger.error(`Cannot unassign seat after 24 hours for ${seat.id}`);
    return NextResponse.json(
      {
        message: "Cannot unassign seat after 24 hours",
      },
      {
        status: 400,
      },
    );
  }

  if (environment === "production") {
    logger.info(`Revoking seat for ${seat.id} in Kajabi`);

    const learner = await getLearnerById(seat.learnerId);

    if (!learner) {
      logger.error(`Learner not found for ${seat.learnerId}`);
      return NextResponse.json(
        {
          message: "Learner not found",
        },
        {
          status: 404,
        },
      );
    }

    if (!learner.name || !learner.email) {
      logger.error(`Seat is not assigned for ${seat.id}`);
      return NextResponse.json(
        {
          message: "Seat is not assigned",
        },
        {
          status: 400,
        },
      );
    }

    const stripeProduct = await stripe.products.retrieve(
      course.stripeProductId,
    );

    if (!stripeProduct) {
      logger.error(`Stripe product not found for ${course.stripeProductId}`);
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

    await revokeOffer(offer_id, activation_id, {
      name: learner.name,
      email: learner.email,
    });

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
    return NextResponse.json(
      {
        message: "Failed to unassign seat",
      },
      {
        status: 500,
      },
    );
  }

  return NextResponse.json({
    unassignedSeat,
  });
}
