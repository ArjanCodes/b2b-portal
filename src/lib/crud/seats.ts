import { Prisma } from "@prisma/client";
import prisma from "../prisma";

export const searchSeats = async (where: Prisma.SeatWhereInput) => {
  const seats = await prisma.seat.findMany({
    where,
  });

  return seats;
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
