import { Prisma } from "@prisma/client";
import db from "@/lib/db";

export const searchSeats = async (
  where: Prisma.SeatWhereInput,
  options?: {
    select?: Prisma.SeatSelect;
    take?: Prisma.SeatCountArgs["take"];
    skip?: Prisma.SeatCountArgs["skip"];
    orderBy?: Prisma.SeatCountArgs["orderBy"];
  },
) => {
  const seats = await db.seat.findMany({
    where,
    ...options,
  });

  return seats;
};

export const getSeatById = async (
  id: string,
  options?: { select?: Prisma.SeatSelect },
) => {
  const seat = await db.seat.findUnique({
    where: { id },
    ...options,
  });

  return seat;
};

export const getSeat = async (
  where: Prisma.SeatWhereInput,
  options?: { select?: Prisma.SeatSelect },
) => {
  const seat = await db.seat.findFirst({
    where,
    ...options,
  });

  return seat;
};

export const updateSeatById = async (
  id: string,
  data: Prisma.XOR<Prisma.SeatUpdateInput, Prisma.SeatUncheckedUpdateInput>,
  options?: { select?: Prisma.SeatSelect },
) => {
  const seat = await db.seat.update({
    where: { id },
    data,
    ...options,
  });

  return seat;
};

export const updateSeatsById = async (
  ids: string[],
  data: Prisma.SeatUpdateInput,
) => {
  const seats = await db.seat.updateMany({
    where: {
      id: {
        in: ids,
      },
    },
    data,
  });

  return seats;
};

export const createSeats = async (data: Prisma.SeatCreateManyInput[]) => {
  const seats = await db.seat.createMany({
    data,
  });

  return seats;
};

export const createEmptySeatsForCourse = async (
  courseId: string,
  organizationId: string,
  quantity: number,
  stripeInvoiceId: string,
) => {
  const seats = await db.seat.createMany({
    data: Array.from({ length: quantity }, () => ({
      courseId,
      organizationId,
      assignedAt: null,
      learnerId: null,
      stripeInvoiceId,
    })),
  });

  return seats;
};

export const deleteSeats = async (where: Prisma.SeatWhereInput) => {
  const seats = await db.seat.deleteMany({
    where,
  });

  return seats;
};
