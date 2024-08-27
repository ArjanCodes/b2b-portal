import { config, environment } from "@/config";
import { validateSession } from "@/lib/auth";
import { getProductById } from "@/lib/crud/products";
import { searchSeats, updateSeatsById } from "@/lib/crud/seats";
import { grantProduct, type KajabiProduct } from "@/lib/kajabi";
import { logger } from "@/lib/logger";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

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

  // If the data is an array, use it as is, otherwise wrap it in an array
  const input = Array.isArray(validationResponse.data)
    ? validationResponse.data
    : [validationResponse.data];

  // Get all organization seats
  const dbSeats = await searchSeats({
    organizationId: organization.id,
    productId: params.productId,
  });

  // Check if there are any available seats
  const availableSeats = dbSeats.filter(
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

  // Remove emails from input that are already assigned
  const seatsToBeAssigned = input.filter(
    (seat) =>
      !dbSeats.some(
        (dbSeat) => dbSeat.email === seat.email && dbSeat.assignedAt,
      ),
  );

  if (seatsToBeAssigned.length <= 0) {
    logger.error(`All seats are already assigned for ${params.productId}`);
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
    logger.error(`Not enough available seats for ${params.productId}`);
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
    seatsToBeAssigned.map(async (seat) => {
      const availableSeat = availableSeats.pop();

      if (!availableSeat) {
        return null;
      }

      if (environment === "production") {
        const firstName = seat.name?.split(" ")[0] || "";
        const lastName = seat.name?.split(" ")[1] || "";

        await grantProduct(
          product.name as KajabiProduct,
          firstName,
          lastName,
          seat.email,
        );
      }

      return updateSeatsById([availableSeat.id], {
        name: seat.name,
        email: seat.email,
        assignedAt: new Date(),
      });
    }),
  );

  return NextResponse.json({ updatedSeats });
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

const unassignSeatSchema = z.object({
  productId: z.string(),
  seatIds: z.array(z.string()),
});
