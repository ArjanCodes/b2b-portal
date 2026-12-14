import { Prisma } from "@prisma/client";
import db from "@/lib/db";

type OrderKeyRef = { organizationId: string; key: string };

const isUniqueConstraintError = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === "P2002";

// Cloud Run ends a request after 5 minutes, so an older claim without a
// response belongs to a request that died.
const ORDER_KEY_LEASE_MS = 10 * 60 * 1000;

export type OrderKeyClaim =
  | { status: "claimed"; claimedAt: Date }
  | { status: "placed"; response: Prisma.JsonValue }
  | { status: "held" }
  | { status: "mismatch" };

/**
 * Claims the key for one request. `placed` returns the response of the order
 * already placed with it, `held` means another request is placing it now, and
 * `mismatch` that the key was sent with a different order.
 */
export async function claimOrderKey(
  ref: OrderKeyRef,
  requestHash: string,
): Promise<OrderKeyClaim> {
  const claimedAt = new Date();
  try {
    await db.orderIdempotencyKey.create({
      data: { ...ref, requestHash, claimedAt, placedAt: null },
    });
    return { status: "claimed", claimedAt };
  } catch (error) {
    if (!isUniqueConstraintError(error)) {
      throw error;
    }
  }

  const existing = await db.orderIdempotencyKey.findUnique({
    where: { organizationId_key: ref },
  });
  if (!existing) {
    // Released by a request that failed since: this one may try again.
    return { status: "held" };
  }
  if (existing.requestHash !== requestHash) {
    return { status: "mismatch" };
  }
  if (existing.placedAt) {
    return { status: "placed", response: existing.response };
  }

  const { count } = await db.orderIdempotencyKey.updateMany({
    where: {
      ...ref,
      placedAt: null,
      claimedAt: { lt: new Date(claimedAt.getTime() - ORDER_KEY_LEASE_MS) },
    },
    data: { claimedAt },
  });
  return count === 1 ? { status: "claimed", claimedAt } : { status: "held" };
}

/** Stores the placed order's response, unless the claim was taken over. */
export async function storeOrderKeyResponse(
  ref: OrderKeyRef,
  claimedAt: Date,
  response: Prisma.InputJsonValue,
) {
  await db.orderIdempotencyKey.updateMany({
    where: { ...ref, claimedAt },
    data: { response, placedAt: new Date() },
  });
}

/** Frees the key after a request that placed nothing, so a retry can. */
export async function releaseOrderKey(ref: OrderKeyRef, claimedAt: Date) {
  await db.orderIdempotencyKey.deleteMany({
    where: { ...ref, claimedAt, placedAt: null },
  });
}
