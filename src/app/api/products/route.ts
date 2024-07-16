import { validateSession } from "@/lib/auth";
import { getOrganizationById } from "@/lib/crud/organizations";
import { getProducts } from "@/lib/crud/products";
import { NextResponse, type NextRequest } from "next/server";

// TODO: Create API key authentication for these routes

export async function GET(_request: NextRequest) {
  const { user } = await validateSession();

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

  const products = await getProducts();

  return NextResponse.json({
    products: products || [],
  });
}
