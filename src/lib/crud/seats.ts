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

export const updatedSeatById = async (
  id: string,
  data: Prisma.SeatUpdateInput,
) => {
  const seat = await prisma.seat.update({
    where: { id },
    data,
  });

  return seat;
};
