import { Prisma } from "@prisma/client";
import db from "@/lib/db";

/**
 * The exactly-once ledger behind Stripe invoice fulfillment.
 *
 * Every claim here is a single conditional update, which MongoDB applies
 * atomically to one document: the caller learns whether *it* won the claim from
 * the number of documents the update matched, so a redelivered webhook that
 * loses the race does nothing instead of repeating the work.
 */

type InvoiceKey = {
  organizationId: string;
  stripeInvoiceId: string;
};

const uniqueKey = ({ organizationId, stripeInvoiceId }: InvoiceKey) => ({
  organizationId_stripeInvoiceId: { organizationId, stripeInvoiceId },
});

const isUniqueConstraintError = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === "P2002";

/**
 * Creates the ledger row for an invoice if it does not exist yet. Two
 * simultaneous deliveries can both try to create it; the loser gets a unique
 * constraint violation, which means the row it wanted is already there.
 *
 * `markedAt` is written as an explicit `null` rather than left out: a `null`
 * filter in MongoDB matches a field that holds `null`, not one that is absent,
 * and the marker claim below is exactly such a filter.
 */
export const ensureInvoiceFulfillment = async (key: InvoiceKey) => {
  try {
    await db.invoiceFulfillment.upsert({
      where: uniqueKey(key),
      create: { ...key, markedAt: null },
      update: {},
    });
  } catch (error) {
    if (!isUniqueConstraintError(error)) {
      throw error;
    }
  }
};

export const getInvoiceFulfillment = async (key: InvoiceKey) => {
  return db.invoiceFulfillment.findUnique({
    where: uniqueKey(key),
  });
};

/**
 * Atomically claims one invoice line. Returns true only if THIS call added the
 * line to the ledger, so only one delivery ever creates that line's seats.
 */
export const claimInvoiceLine = async (key: InvoiceKey, lineKey: string) => {
  const result = await db.invoiceFulfillment.updateMany({
    where: {
      ...key,
      NOT: { fulfilledLines: { has: lineKey } },
    },
    data: {
      fulfilledLines: { push: lineKey },
    },
  });

  return result.count === 1;
};

/**
 * Gives a claimed line back, so a delivery that failed after claiming it does
 * not leave the line permanently unfulfillable.
 */
export const releaseInvoiceLine = async (key: InvoiceKey, lineKey: string) => {
  const fulfillment = await getInvoiceFulfillment(key);
  if (!fulfillment) {
    return;
  }

  await db.invoiceFulfillment.updateMany({
    where: key,
    data: {
      fulfilledLines: fulfillment.fulfilledLines.filter(
        (line) => line !== lineKey,
      ),
    },
  });
};

/**
 * Atomically claims the right to write the `fulfilled` marker back to Stripe.
 * Returns true only if THIS call claimed it, so the marker is written — and the
 * invoice considered fulfilled — exactly once.
 */
export const claimInvoiceFulfilledMarker = async (key: InvoiceKey) => {
  const result = await db.invoiceFulfillment.updateMany({
    where: { ...key, markedAt: null },
    data: { markedAt: new Date() },
  });

  return result.count === 1;
};

/** Gives the marker claim back after a failed write, so a retry can mark it. */
export const releaseInvoiceFulfilledMarker = async (key: InvoiceKey) => {
  await db.invoiceFulfillment.updateMany({
    where: key,
    data: { markedAt: null },
  });
};
