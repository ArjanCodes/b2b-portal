import { Prisma } from "@prisma/client";
import {
  classifySeat,
  classifySeats,
  countSeatStates,
  expiresAtFor,
} from "@/features/seats/term";
import db from "@/lib/db";

export const releasedSeatData = {
  learnerId: null,
  assignedAt: null,
  expiresAt: null,
} as const satisfies Prisma.SeatUncheckedUpdateInput;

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

export const getSeatsByOrganization = async (organizationId: string) => {
  const seats = await db.seat.findMany({
    where: { organizationId },
  });

  return classifySeats(seats);
};

/** Each seat's course and state, for pages that need no more of the seat. */
export const getSeatCoursesByOrganization = async (organizationId: string) => {
  const seats = await db.seat.findMany({
    where: { organizationId },
    select: {
      courseId: true,
      learnerId: true,
      assignedAt: true,
      expiresAt: true,
    },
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

// `durationDays` never changes after seat creation, so reading it before the
// claim is race-free.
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

type InvoiceKey = { organizationId: string; stripeInvoiceId: string };

export const createInvoiceSeatAssignment = async (
  data: InvoiceKey & { courseId: string; learnerIds: string[] },
) => {
  await db.invoiceSeatAssignment.create({ data });
};

export const getInvoiceSeatAssignment = async (key: InvoiceKey) => {
  return db.invoiceSeatAssignment.findUnique({
    where: { organizationId_stripeInvoiceId: key },
  });
};

/** The invoice's seats for a course, in the fixed order learners pair with. */
export const getInvoiceSeatsForCourse = async (
  key: InvoiceKey,
  courseId: string,
) => {
  return db.seat.findMany({
    where: { ...key, courseId },
    orderBy: { id: "asc" },
    select: { id: true, learnerId: true },
  });
};

/** The seats an invoice created, in the order they were created. */
export const getInvoiceSeats = async (key: InvoiceKey) => {
  return db.seat.findMany({
    where: key,
    orderBy: { id: "asc" },
    select: {
      id: true,
      courseId: true,
      learnerId: true,
      assignedAt: true,
      expiresAt: true,
    },
  });
};

export const deleteUnclaimedSeatsByIds = async (ids: string[]) => {
  return db.seat.deleteMany({
    where: { id: { in: ids }, learnerId: null, assignedAt: null },
  });
};
