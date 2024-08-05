import { config, environment } from "@/config";
import { validateSession } from "@/lib/auth";
import { getOrganizationById } from "@/lib/crud/organizations";
import { getProductById } from "@/lib/crud/products";
import { searchSeats, updateSeatsById } from "@/lib/crud/seats";
import { logger } from "@/lib/logger";
import { assignMultipleSeats, assignSingleSeat } from "@/lib/operations/seats";
import { assignSeatSchema, unassignSeatSchema } from "@/lib/validators/seats";
import { Seat } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: { productId: string } },
) {
  const user = await validateSession(request);

  if (!user) {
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

  const organization = await getOrganizationById(user.organizationId);

  if (!organization) {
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

  const product = await getProductById(params.productId);

  if (!product) {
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
    productId: params.productId,
  });

  return NextResponse.json({
    seats,
  });
}

export async function POST(
  request: NextRequest,
  { params }: { params: { productId: string } },
) {
  const user = await validateSession(request);

  if (!user) {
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

  const organization = await getOrganizationById(user.organizationId);

  if (!organization) {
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

  const product = await getProductById(params.productId);

  if (!product) {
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
    return NextResponse.json(
      {
        error: "Invalid request body",
      },
      {
        status: 400,
      },
    );
  }

  const seats = await searchSeats({
    organizationId: organization.id,
    productId: params.productId,
  });

  const availableSeats = seats.filter(
    (seat) => !seat.email && !seat.assignedAt,
  );

  if (availableSeats.length <= 0) {
    return NextResponse.json(
      {
        error: "No available seats",
      },
      {
        status: 400,
      },
    );
  }

  const seatsToBeAssigned = validationResponse.data;

  let updatedSeats: Seat[] = [];

  try {
    if (Array.isArray(seatsToBeAssigned)) {
      updatedSeats = await assignMultipleSeats({
        seatsToBeAssigned,
        availableSeats,
        seats,
      });
    } else {
      updatedSeats = [
        await assignSingleSeat({
          seatToBeAssigned: seatsToBeAssigned,
          availableSeats,
          seats,
        }),
      ];
    }
  } catch (error: any) {
    logger.error(error);
    return NextResponse.json(
      {
        error: error.message,
      },
      {
        status: 400,
      },
    );
  }

  // TODO: Assign seats in Kajabi
  if (environment === "production") {
  }

  return NextResponse.json({
    seats: updatedSeats,
  });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { productId: string } },
) {
  if (!config.featureFlags.bulkUnassignEnabled) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const user = await validateSession(request);

  if (!user) {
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

  const organization = await getOrganizationById(user.organizationId);

  if (!organization) {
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

  const product = await getProductById(params.productId);

  if (!product) {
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

  const validationResponse = unassignSeatSchema.safeParse(body);

  if (!validationResponse.success) {
    return NextResponse.json(
      {
        error: "Invalid request body",
      },
      {
        status: 400,
      },
    );
  }

  const seats = await searchSeats({
    organizationId: organization.id,
    productId: params.productId,
  });

  const seatIds = validationResponse.data.seatIds;

  const seatsToBeUnassigned = seats.filter(
    (seat) =>
      seatIds.includes(seat.id) &&
      seat.assignedAt &&
      seat.assignedAt.getTime() + 24 * 60 * 60 * 1000 > Date.now(),
  );

  if (seatsToBeUnassigned.length <= 0) {
    return NextResponse.json(
      {
        error: "No seats to unassign",
      },
      {
        status: 400,
      },
    );
  }

  const updatedSeats = await updateSeatsById(seatIds, {
    name: null,
    email: null,
    assignedAt: null,
  });

  return NextResponse.json({
    seats: updatedSeats,
  });
}
