import { validateSession } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { NextResponse, type NextRequest } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: { productId: string } },
) {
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

  const product = (organization?.products || []).find(
    (product) => product.id === params.productId,
  );

  if (!product) {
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

  const seats = await prisma.seat.findMany({
    where: {
      productId: product.id,
      organizationId: organization?.id,
    },
  });

  // TODO: Return all seats
  return NextResponse.json({
    seats,
  });
}

export async function POST(
  request: NextRequest,
  { params }: { params: { productId: string } },
) {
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

  const product = (organization?.products || []).find(
    (product) => product.id === params.productId,
  );

  if (!product) {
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

  const seats = await prisma.seat.findMany({
    where: {
      productId: product.id,
      organizationId: organization?.id,
    },
  });

  return NextResponse.json({
    seats,
  });
}
export async function DELETE(
  request: NextRequest,
  { params }: { params: { productId: string } },
) {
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

  const product = (organization?.products || []).find(
    (product) => product.id === params.productId,
  );

  if (!product) {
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

  const seats = await prisma.seat.findMany({
    where: {
      productId: product.id,
      organizationId: organization?.id,
    },
  });
  // TODO: Delete all seats
  return NextResponse.json({
    seats,
  });
}
