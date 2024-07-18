import { validateSession } from "@/lib/auth";
import { getProductById } from "@/lib/crud/products";
import { searchSeats, updatedSeatById } from "@/lib/crud/seats";
import { NextResponse, type NextRequest } from "next/server";

// TODO: Create API key authentication for these routes

export async function GET(
  request: NextRequest,
  { params }: { params: { productId: string; seatId: string } },
) {
  const { user } = await validateSession();

  if (!user) {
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
    organizationId: user.organizationId,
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
  const { user } = await validateSession();

  if (!user) {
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
    organizationId: user.organizationId,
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

  const updatedSeat = await updatedSeatById(seat.id, {
    name: "",
    email: "",
    assignedAt: null,
  });

  return NextResponse.json({
    unassignedSeat: updatedSeat,
  });
}
