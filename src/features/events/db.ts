import { type Event, type EventType, Prisma } from "@prisma/client";
import db from "@/lib/db";

const isUniqueConstraintError = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === "P2002";

export type CreateEventResult =
  | { status: "created"; event: Event }
  | { status: "duplicate" };

export async function createEvent(input: {
  type: EventType;
  organizationId: string;
  actorUserId?: string;
  dedupeKey?: string;
  payload: Prisma.InputJsonValue;
}): Promise<CreateEventResult> {
  try {
    const event = await db.event.create({
      data: {
        type: input.type,
        organizationId: input.organizationId,
        ...(input.actorUserId !== undefined
          ? { actorUserId: input.actorUserId }
          : {}),
        ...(input.dedupeKey !== undefined
          ? { dedupeKey: input.dedupeKey }
          : {}),
        payload: input.payload,
      },
    });
    return { status: "created", event };
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return { status: "duplicate" };
    }
    throw error;
  }
}

export async function listRecentEvents(limit: number) {
  return db.event.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit,
  });
}
