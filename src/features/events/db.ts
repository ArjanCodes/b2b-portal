import { type Event, type EventType, Prisma } from "@prisma/client";
import db from "@/lib/db";

const isUniqueConstraintError = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === "P2002";

let dedupeIndexReady: Promise<void> | null = null;

// Prisma's `@unique` on MongoDB creates a non-sparse unique index that treats
// missing fields as null and collides on the second event without a dedupeKey.
// Creating the sparse unique index idempotently here keeps dedupe enforced in
// every environment without a manual database setup step.
export function ensureEventDedupeIndex(): Promise<void> {
  if (!dedupeIndexReady) {
    dedupeIndexReady = db
      .$runCommandRaw({
        createIndexes: "events",
        indexes: [
          {
            key: { dedupeKey: 1 },
            name: "events_dedupeKey_sparse_key",
            unique: true,
            sparse: true,
          },
        ],
      })
      .then(() => undefined)
      .catch((error) => {
        dedupeIndexReady = null;
        throw error;
      });
  }
  return dedupeIndexReady;
}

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
  await ensureEventDedupeIndex();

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
