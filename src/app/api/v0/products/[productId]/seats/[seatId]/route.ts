import { environment } from "@/config";
import { validateSession } from "@/lib/auth";
import { getProductById } from "@/lib/crud/products";
import { searchSeats, updateSeatById } from "@/lib/crud/seats";
import { KajabiProduct, revokeProduct } from "@/lib/kajabi";
import { logger } from "@/lib/logger";
import { NextResponse, type NextRequest } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: { productId: string; seatId: string } },
) {
  const organization = await validateSession(request);

  if (!organization) {
    return NextResponse.json(
      {
        message: "Unauthorized",
      },
      {
        status: 401,
      },
    );
  }

  const { productId, seatId } = params;

  const product = await getProductById(productId);

  if (!product) {
    return NextResponse.json(
      {
        message: "Product not found",
      },
      {
        status: 404,
      },
    );
  }

  const seats = await searchSeats({
    productId,
    id: seatId,
    organizationId: organization.id,
  });

  if (seats.length === 0) {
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
  { params }: { params: { productId: string; seatId: string } },
) {
  const organization = await validateSession(request);

  if (!organization) {
    return NextResponse.json(
      {
        message: "Unauthorized",
      },
      {
        status: 401,
      },
    );
  }

  const { productId, seatId } = params;

  const product = await getProductById(productId);

  if (!product) {
    return NextResponse.json(
      {
        message: "Product not found",
      },
      {
        status: 404,
      },
    );
  }

  const seats = await searchSeats({
    productId,
    id: seatId,
    organizationId: organization.id,
  });

  if (seats.length === 0) {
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
    if (!seat.name || !seat.email) {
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
      product.name as KajabiProduct,
      firstName,
      lastName,
      seat.email,
    );

    logger.info(`Seat for ${seat.email} revoked in Kajabi`);
  }

  const updatedSeat = await updateSeatById(seat.id, {
    name: "",
    email: "",
    assignedAt: null,
  });

  if (!updatedSeat) {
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
    unassignedSeat: updatedSeat,
  });
}
