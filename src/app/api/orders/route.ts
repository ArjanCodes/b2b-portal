import { validateSession } from "@/lib/auth";
import prisma from "@/lib/prisma";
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

  const organization = await prisma.organization.findUnique({
    where: {
      id: user?.organizationId,
    },
  });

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

  const orders = await prisma.order.findMany({
    where: {
      organizationId: user.organizationId,
    },
  });

  return NextResponse.json({
    orders: orders || [],
  });
}
