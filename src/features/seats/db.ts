import { Prisma } from "@prisma/client";
import {
  classifySeat,
  classifySeats,
  countSeatStates,
  expiresAtFor,
} from "@/features/seats/term";
import db from "@/lib/db";

/**
 * The fields every seat release site writes to hand a seat back to
 * unassigned: clearing `expiresAt` alongside the learner and assignment
 * fields keeps a released seat from carrying a stale expiry into its next
 * assignment.
 */
export const releasedSeatData = {
  learnerId: null,
  assignedAt: null,
  expiresAt: null,
} as const satisfies Prisma.SeatUncheckedUpdateInput;

/**
 * The seat + learner shape the public API's `SeatSchema` documents. Defined
 * once so the query shape and its payload type stay in a single place.
 */
export const seatWithLearnerSelect = Prisma.validator<Prisma.SeatSelect>()({
  id: true,
  learner: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
  assignedAt: true,
});

export type SeatWithLearner = Prisma.SeatGetPayload<{
  select: typeof seatWithLearnerSelect;
}>;

/**
 * The seat detail shape the public API's `SeatDetailSchema` documents:
 * seat + learner + course + metadata.
 */
export const seatDetailSelect = Prisma.validator<Prisma.SeatSelect>()({
  id: true,
  metadata: true,
  learner: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
  course: {
    select: {
      id: true,
      name: true,
    },
  },
  assignedAt: true,
});

export type SeatDetail = Prisma.SeatGetPayload<{
  select: typeof seatDetailSelect;
}>;

export const getSeatsByOrganization = async (organizationId: string) => {
  const seats = await db.seat.findMany({
    where: { organizationId },
  });

  return classifySeats(seats);
};

export const countSeatsByOrganization = async (organizationId: string) => {
  const seats = await db.seat.findMany({
    where: { organizationId },
    select: {
      learnerId: true,
      assignedAt: true,
      expiresAt: true,
    },
  });

  return countSeatStates(seats);
};

export const getSeatsForCourse = async (
  organizationId: string,
  courseId: string,
) => {
  const seats = await db.seat.findMany({
    where: { organizationId, courseId },
  });

  return classifySeats(seats);
};

export const getSeatsForLearner = async (
  organizationId: string,
  learnerId: string,
) => {
  const seats = await db.seat.findMany({
    where: { organizationId, learnerId },
  });

  return classifySeats(seats);
};

export const getSeatsByIds = async (ids: string[]) => {
  const seats = await db.seat.findMany({
    where: { id: { in: ids } },
  });

  return classifySeats(seats);
};

export const getSeatById = async (id: string) => {
  const seat = await db.seat.findUnique({
    where: { id },
  });

  return seat ? classifySeat(seat) : null;
};

export const getSeatWithLearnerById = async (id: string) => {
  return db.seat.findUnique({
    where: { id },
    select: seatWithLearnerSelect,
  });
};

export const getSeat = async ({
  id,
  courseId,
  organizationId,
}: {
  id: string;
  courseId: string;
  organizationId: string;
}) => {
  const seat = await db.seat.findFirst({
    where: { id, courseId, organizationId },
  });

  return seat ? classifySeat(seat) : null;
};

export const updateSeatById = async (
  id: string,
  data: Prisma.XOR<Prisma.SeatUpdateInput, Prisma.SeatUncheckedUpdateInput>,
) => {
  return db.seat.update({
    where: { id },
    data,
  });
};

/** Updates a seat and returns it in the `seatDetailSelect` shape. */
export const updateSeatDetailById = async (
  id: string,
  data: Prisma.XOR<Prisma.SeatUpdateInput, Prisma.SeatUncheckedUpdateInput>,
) => {
  return db.seat.update({
    where: { id },
    data,
    select: seatDetailSelect,
  });
};

/**
 * Atomically claims a free seat for a learner. Returns true only if THIS call
 * flipped the seat from unassigned to assigned. The `learnerId: null` /
 * `assignedAt: null` guard in the `where` lets the database arbitrate
 * availability, so two concurrent requests can never take the same seat.
 *
 * `durationDays` is immutable after seat creation, so reading it before the
 * conditional update below is race-free: whichever request wins the claim
 * stamps the expiry that duration implies.
 */
export const claimSeatById = async (seatId: string, learnerId: string) => {
  const seat = await db.seat.findUnique({
    where: { id: seatId },
    select: { durationDays: true },
  });

  const now = new Date();

  const result = await db.seat.updateMany({
    where: { id: seatId, learnerId: null, assignedAt: null },
    data: {
      learnerId,
      assignedAt: now,
      expiresAt: expiresAtFor(now, seat?.durationDays ?? null),
    },
  });

  return result.count === 1;
};

export const createEmptySeats = async (
  {
    organizationId,
    courseId,
    count,
    durationDays,
    stripeInvoiceId = null,
  }: {
    organizationId: string;
    courseId: string;
    count: number;
    durationDays: number | null;
    stripeInvoiceId?: string | null;
  },
  client: Prisma.TransactionClient = db,
) => {
  return client.seat.createMany({
    data: Array.from({ length: count }, () => ({
      organizationId,
      courseId,
      durationDays,
      stripeInvoiceId,
      ...releasedSeatData,
    })),
  });
};

/**
 * Creates the empty seats an invoice still owes an organization for a course,
 * and only those. Counting what that invoice already produced makes the call
 * idempotent: a redelivered webhook, or a retry after a create that only got
 * half way, tops the course up to the invoiced quantity instead of doubling it.
 * Returns how many seats this call created.
 */
export const createMissingSeatsForCourse = async (
  courseId: string,
  organizationId: string,
  quantity: number,
  stripeInvoiceId: string,
  durationDays: number | null,
  client: Prisma.TransactionClient = db,
) => {
  const existing = await client.seat.count({
    where: { courseId, organizationId, stripeInvoiceId },
  });

  const missing = quantity - existing;
  if (missing < 1) {
    return 0;
  }

  await createEmptySeats(
    {
      organizationId,
      courseId,
      count: missing,
      durationDays,
      stripeInvoiceId,
    },
    client,
  );

  return missing;
};

export const deleteSeatsByIds = async (ids: string[]) => {
  return db.seat.deleteMany({
    where: { id: { in: ids } },
  });
};
