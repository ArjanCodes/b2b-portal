import { config, environment } from "@/config";
import { validateSession } from "@/lib/auth";
import { getProductById } from "@/lib/crud/products";
import { searchSeats, updateSeatsById } from "@/lib/crud/seats";
import { grantProduct, type KajabiProduct } from "@/lib/kajabi";
import { logger } from "@/lib/logger";
import { assignMultipleSeats, assignSingleSeat } from "@/lib/operations/seats";
import { assignSeatSchema, unassignSeatSchema } from "@/lib/validators/seats";
import { Seat } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: { productId: string } },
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

  const product = await getProductById(params.productId);

  if (!product) {
    logger.error(`Product not found for ${params.productId}`);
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

  logger.info(`${seats.length || 0} seats found for ${params.productId}`);

  return NextResponse.json({
    seats,
  });
}

export async function POST(
  request: NextRequest,
  { params }: { params: { productId: string } },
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

  const product = await getProductById(params.productId);

  if (!product) {
    logger.error(`Product not found for ${params.productId}`);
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

  const existingSeats = await searchSeats({
    organizationId: organization.id,
    productId: params.productId,
  });

  const availableSeats = existingSeats.filter(
    (seat) => !seat.email && !seat.assignedAt,
  );

  if (availableSeats.length <= 0) {
    logger.error(`No available seats for ${params.productId}`);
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
        existingSeats,
      });
    } else {
      updatedSeats = [
        await assignSingleSeat({
          seatToBeAssigned: seatsToBeAssigned,
          existingSeats,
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

  if (updatedSeats.length <= 0) {
    logger.error("No seats assigned");
    return NextResponse.json(
      {
        error: "No seats assigned",
      },
      {
        status: 400,
      },
    );
  }

  if (environment === "production") {
    for (const seat of updatedSeats) {
      if (!seat.email || !seat.name) {
        continue;
      }

      const firstName = seat.name?.split(" ")[0];
      const lastName = seat.name?.split(" ")[1];

      await grantProduct(
        product.name as KajabiProduct,
        firstName,
        lastName,
        seat.email,
      );
    }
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

  const product = await getProductById(params.productId);

  if (!product) {
    logger.error(`Product not found for ${params.productId}`);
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
    logger.error("Invalid request body", validationResponse.error);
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
    logger.error(`No seats to unassign for ${params.productId}`);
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

  logger.info(
    `${updatedSeats.count || 0} seats unassigned for ${params.productId}`,
  );

  return NextResponse.json({
    seats: updatedSeats,
  });
}
