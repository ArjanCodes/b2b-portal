import { NextResponse, type NextRequest } from "next/server";

// TODO: Create API key authentication for these routes

export async function GET(
  request: NextRequest,
  { params }: { params: { productId: string; seatId: string } },
) {
  // TODO: Return the seat with the given ID
  return NextResponse.json({
    seat: {},
  });
}
export async function PUT(
  request: NextRequest,
  { params }: { params: { productId: string; seatId: string } },
) {
  // TODO: Update the seat with the given ID
  return NextResponse.json({
    seat: {},
  });
}
export async function DELETE(
  request: NextRequest,
  { params }: { params: { productId: string; seatId: string } },
) {
  // TODO: Delete the seat with the given ID
  return NextResponse.json({
    seat: {},
  });
}
