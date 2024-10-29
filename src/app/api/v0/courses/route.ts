import { getCourses } from "@/lib/crud/courses";
import { NextResponse, type NextRequest } from "next/server";

export async function GET(_request: NextRequest) {
  const courses = await getCourses({
    id: true,
    name: true,
    description: true,
    prices: {
      select: {
        stripePriceId: false,
        amount: true,
        currency: true,
      },
    },
    imageUrl: false,
    stripeProductId: false,
    metadata: false,
  });

  return NextResponse.json({
    courses: courses || [],
  });
}
