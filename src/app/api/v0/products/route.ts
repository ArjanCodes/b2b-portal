import { getProducts } from "@/lib/crud/products";
import { NextResponse, type NextRequest } from "next/server";

export async function GET(_request: NextRequest) {
  const products = await getProducts({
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
    products: products || [],
  });
}
