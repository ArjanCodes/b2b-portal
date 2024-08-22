import { Prisma } from "@prisma/client";
import prisma from "../prisma";

export const searchSeats = async (
  where: Prisma.SeatWhereInput,
  options?: {
    select?: Prisma.SeatSelect;
    take?: Prisma.SeatCountArgs["take"];
    skip?: Prisma.SeatCountArgs["skip"];
    orderBy?: Prisma.SeatCountArgs["orderBy"];
  },
) => {
  const seats = await prisma.seat.findMany({
    where,
    select: options?.select,
    take: options?.take,
    skip: options?.skip,
    orderBy: options?.orderBy,
  });

  return seats;
};

export const getSeatById = async (id: string) => {
  const seat = await prisma.seat.findUnique({
    where: { id },
  });

  return seat;
};

export const updateSeatById = async (
  id: string,
  data: Prisma.XOR<Prisma.SeatUpdateInput, Prisma.SeatUncheckedUpdateInput>,
) => {
  const seat = await prisma.seat.update({
    where: { id },
    data,
  });

  return seat;
};

export const updateSeatsById = async (
  ids: string[],
  data: Prisma.SeatUpdateInput,
) => {
  const seats = await prisma.seat.updateMany({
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
  const seats = await prisma.seat.createMany({
    data,
  });

  return seats;
};

export const deleteSeats = async (where: Prisma.SeatWhereInput) => {
  const seats = await prisma.seat.deleteMany({
    where,
  });

  return seats;
};
