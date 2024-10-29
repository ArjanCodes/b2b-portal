import { environment } from "@/config";
import { validateSession } from "@/lib/auth";
import { getCourseById } from "@/lib/crud/courses";
import { searchSeats, updateSeatById } from "@/lib/crud/seats";
import { KajabiProduct, revokeProduct } from "@/lib/kajabi";
import { logger } from "@/lib/logger";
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

  if (!seat.assignedAt) {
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
    logger.info(`Revoking seat for ${seat.email} in Kajabi`);
    if (!seat.name || !seat.email) {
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

    const firstName = seat.name?.split(" ")[0] || "";
    const lastName = seat.name?.split(" ")[1] || "";

    await revokeProduct(
      course.name as KajabiProduct,
      firstName,
      lastName,
      seat.email,
    );

    logger.info(`Seat for ${seat.email} revoked in Kajabi`);
  }

  const unassignedSeat = await updateSeatById(seat.id, {
    name: "",
    email: "",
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
