import { NextResponse, type NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  // TODO: Return all products
  return NextResponse.json({
    seats: [],
  });
}
