import type { Prisma } from "@prisma/client";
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

export const getSeatById = async <
  T extends Omit<Prisma.SeatFindUniqueArgs, "where"> = object,
>(
  id: string,
  options?: Prisma.SelectSubset<T, Omit<Prisma.SeatFindUniqueArgs, "where">>,
) => {
  const seat = await db.seat.findUnique({
    where: { id },
    ...(options as Omit<Prisma.SeatFindUniqueArgs, "where">),
  });

  return seat as Prisma.SeatGetPayload<T> | null;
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

export const updateSeatById = async <
  T extends Omit<Prisma.SeatUpdateArgs, "where" | "data"> = object,
>(
  id: string,
  data: Prisma.XOR<Prisma.SeatUpdateInput, Prisma.SeatUncheckedUpdateInput>,
  options?: Prisma.SelectSubset<
    T,
    Omit<Prisma.SeatUpdateArgs, "where" | "data">
  >,
) => {
  const seat = await db.seat.update({
    where: { id },
    data,
    ...(options as Omit<Prisma.SeatUpdateArgs, "where" | "data">),
  });

  return seat as Prisma.SeatGetPayload<T>;
};

/**
 * Atomically claims a free seat for a learner. Returns true only if THIS call
 * flipped the seat from unassigned to assigned. The `learnerId: null` /
 * `assignedAt: null` guard in the `where` lets the database arbitrate
 * availability, so two concurrent requests can never take the same seat.
 */
export const claimSeatById = async (seatId: string, learnerId: string) => {
  const result = await db.seat.updateMany({
    where: { id: seatId, learnerId: null, assignedAt: null },
    data: { learnerId, assignedAt: new Date() },
  });

  return result.count === 1;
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
