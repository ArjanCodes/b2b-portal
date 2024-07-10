import { validateSession } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

// TODO: Create API key authentication for these routes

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

  return NextResponse.json({
    seats,
  });
}

// This could either be a single seat or an array of seats
const assignSeatSchema = z.union([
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
]);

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

  const body = await request.json();

  const validationResponse = assignSeatSchema.safeParse(body);

  if (!validationResponse.success) {
    return NextResponse.json(
      {
        error: "Invalid request body",
      },
      {
        status: 400,
        statusText: "Bad Request",
      },
    );
  }

  const seats = await prisma.seat.findMany({
    where: {
      productId: product.id,
      organizationId: organization?.id,
    },
  });

  const availableSeats = product.totalSeats - seats.length;

  if (availableSeats <= 0) {
    return NextResponse.json(
      {
        error: "No available seats",
      },
      {
        status: 400,
        statusText: "Bad Request",
      },
    );
  }

  const newSeats = validationResponse.data;

  if (Array.isArray(newSeats)) {
    // Bulk insert
    const existingSeats = seats.map((seat) => seat.email);
    const filteredSeats = newSeats.filter(
      (seat) => !existingSeats.includes(seat.email),
    );

    if (filteredSeats.length > availableSeats) {
      return NextResponse.json(
        {
          error: "Not enough available seats",
        },
        {
          status: 400,
          statusText: "Bad Request",
        },
      );
    }

    if (!filteredSeats.length) {
      return NextResponse.json(
        {
          error: "All seats already exist",
        },
        {
          status: 400,
          statusText: "Bad Request",
        },
      );
    }

    await prisma.seat.createMany({
      data: filteredSeats.map((seat) => ({
        productId: product.id,
        organizationId: organization.id,
        name: seat.name,
        email: seat.email,
        assignedAt: new Date(),
      })),
    });
  } else {
    const existingSeat = seats.find((seat) => seat.email === newSeats.email);

    if (existingSeat) {
      return NextResponse.json(
        {
          error: "Seat already exists",
        },
        {
          status: 400,
          statusText: "Bad Request",
        },
      );
    }

    // Unique insert
    await prisma.seat.create({
      data: {
        productId: product.id,
        organizationId: organization.id,
        name: newSeats.name,
        email: newSeats.email,
        assignedAt: new Date(),
      },
    });
  }

  // TODO: Send email to seat assignee

  // TODO: Assign seat in Kajabi

  const updatedSeats = await prisma.seat.findMany({
    where: {
      productId: product.id,
      organizationId: organization?.id,
    },
  });

  return NextResponse.json({
    seats: updatedSeats,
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
