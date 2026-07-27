import { Prisma } from "@prisma/client";
import db from "@/lib/db";

/**
 * The exactly-once ledger behind Stripe invoice fulfillment.
 *
 * Every claim here is a single atomic statement (an insert against a unique
 * index, a conditional update, or a delete), which MongoDB applies atomically
 * to one document: the caller learns whether *it* won the claim from that one
 * statement's outcome, so a redelivered webhook that loses the race does
 * nothing instead of repeating the work.
 */

type InvoiceKey = {
  organizationId: string;
  stripeInvoiceId: string;
};

const lineUniqueKey = (
  { organizationId, stripeInvoiceId }: InvoiceKey,
  lineKey: string,
) => ({
  organizationId_stripeInvoiceId_lineKey: {
    organizationId,
    stripeInvoiceId,
    lineKey,
  },
});

const isUniqueConstraintError = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === "P2002";

/**
 * Creates the invoice-level ledger row if it does not exist yet. A plain
 * create, not an upsert: two simultaneous deliveries can both try, and the
 * loser's unique constraint violation means the row it wanted is already there.
 *
 * `markedAt` is written as an explicit `null` rather than left out: a `null`
 * filter in MongoDB matches a field that holds `null`, not one that is absent,
 * and the marker claim below is exactly such a filter.
 */
export const ensureInvoiceFulfillment = async (key: InvoiceKey) => {
  try {
    await db.invoiceFulfillment.create({ data: { ...key, markedAt: null } });
  } catch (error) {
    if (!isUniqueConstraintError(error)) {
      throw error;
    }
  }
};

/**
 * Atomically claims one invoice line. The claim is the row itself, created
 * against the unique index, so of two concurrent deliveries exactly one gets
 * `true` and creates that line's seats; the loser's unique constraint
 * violation means another delivery holds the line, or already fulfilled it.
 */
export const claimInvoiceLine = async (key: InvoiceKey, lineKey: string) => {
  try {
    await db.invoiceLineFulfillment.create({
      data: { ...key, lineKey, fulfilledAt: null },
    });
    return true;
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return false;
    }
    throw error;
  }
};

/**
 * Records that a claimed line's work is done. Only the delivery holding the
 * claim calls this, so it is an unconditional update of that one row; the
 * timestamp is what lets a later delivery tell a fulfilled line from one whose
 * claim is merely held.
 */
export const markInvoiceLineFulfilled = async (
  key: InvoiceKey,
  lineKey: string,
) => {
  await db.invoiceLineFulfillment.update({
    where: lineUniqueKey(key, lineKey),
    data: { fulfilledAt: new Date() },
  });
};

/**
 * Gives a claimed line back, so a delivery that failed after claiming it does
 * not leave the line permanently unfulfillable. The row is the claim, so a
 * single delete releases it without touching any other line's claim.
 */
export const releaseInvoiceLine = async (key: InvoiceKey, lineKey: string) => {
  await db.invoiceLineFulfillment.deleteMany({ where: { ...key, lineKey } });
};

/** Whether a line's work is known to be complete, not merely claimed. */
export const isInvoiceLineFulfilled = async (
  key: InvoiceKey,
  lineKey: string,
) => {
  const line = await db.invoiceLineFulfillment.findUnique({
    where: lineUniqueKey(key, lineKey),
  });

  return line?.fulfilledAt != null;
};

/**
 * Atomically claims the right to write the `fulfilled` marker back to Stripe.
 * Returns the claim's timestamp only if THIS call claimed it, so the marker is
 * written, and the invoice considered fulfilled, exactly once; the timestamp
 * is the caller's proof of ownership for `releaseInvoiceFulfilledMarker`.
 */
export const claimInvoiceFulfilledMarker = async (key: InvoiceKey) => {
  const claimedAt = new Date();
  const result = await db.invoiceFulfillment.updateMany({
    where: { ...key, markedAt: null },
    data: { markedAt: claimedAt },
  });

  return result.count === 1 ? claimedAt : null;
};

/**
 * Gives the marker claim back after a failed write, so a retry can mark it.
 * Conditional on the caller's own claim timestamp, so a release that arrives
 * late can never clear a claim another delivery has since taken.
 */
export const releaseInvoiceFulfilledMarker = async (
  key: InvoiceKey,
  claimedAt: Date,
) => {
  await db.invoiceFulfillment.updateMany({
    where: { ...key, markedAt: claimedAt },
    data: { markedAt: null },
  });
};
