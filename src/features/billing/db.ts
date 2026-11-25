import { Prisma } from "@prisma/client";
import db from "@/lib/db";
import { DomainError } from "@/lib/errors";

/**
 * The exactly-once ledger behind Stripe invoice fulfillment.
 *
 * Every claim here is a single atomic statement (an insert against a unique
 * index, a conditional update, or a delete), which MongoDB applies atomically
 * to one document: the caller learns whether *it* won the claim from that one
 * statement's outcome. A line's seats are written in one transaction with the
 * line's fulfilled mark, fenced on the claim.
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
 * How long a line claim stays exclusive. A delivery finishes a line in
 * seconds, and Cloud Run ends a request after its default 5-minute timeout, so
 * a claim older than this belongs to a delivery that crashed or hung. Stripe
 * retries a failed event with exponential backoff for up to 3 days, so a retry
 * that comes inside the lease answers 400 and a later one takes the line over. The lease only decides when a takeover may happen;
 * `fulfillClaimedInvoiceLine` keeps a takeover safe even when the original
 * delivery is still alive.
 */
export const INVOICE_LINE_LEASE_MS = 10 * 60 * 1000;

export type InvoiceLineClaim =
  | { status: "claimed"; claimedAt: Date }
  | { status: "fulfilled" }
  | { status: "held" };

/**
 * Claims one invoice line for this delivery. A new line is claimed by inserting
 * its row against the unique index. A line whose claim has outlived the lease
 * is taken over by one conditional update, so of two deliveries racing for an
 * expired claim exactly one wins. The returned `claimedAt` is the claim's
 * fencing token.
 *
 * A row without `claimedAt` predates the lease and leases from `createdAt`. The
 * branches use `isSet`, never a `null` filter: in MongoDB a missing field does
 * not match `null`.
 */
export const claimInvoiceLine = async (
  key: InvoiceKey,
  lineKey: string,
): Promise<InvoiceLineClaim> => {
  const claimedAt = new Date();
  try {
    await db.invoiceLineFulfillment.create({
      data: { ...key, lineKey, claimedAt, fulfilledAt: null },
    });
    return { status: "claimed", claimedAt };
  } catch (error) {
    if (!isUniqueConstraintError(error)) {
      throw error;
    }
  }

  const expired = new Date(claimedAt.getTime() - INVOICE_LINE_LEASE_MS);
  const { count } = await db.invoiceLineFulfillment.updateMany({
    where: {
      ...key,
      lineKey,
      fulfilledAt: null,
      OR: [
        { claimedAt: { not: null, lt: expired } },
        { claimedAt: { isSet: false }, createdAt: { not: null, lt: expired } },
        { claimedAt: null, createdAt: { not: null, lt: expired } },
      ],
    },
    data: { claimedAt },
  });
  if (count === 1) {
    return { status: "claimed", claimedAt };
  }

  const line = await db.invoiceLineFulfillment.findUnique({
    where: lineUniqueKey(key, lineKey),
  });
  return line?.fulfilledAt != null
    ? { status: "fulfilled" }
    : { status: "held" };
};

/**
 * Marks a claimed line fulfilled and runs `createSeats` in one transaction,
 * fenced on the caller's claim token. If another delivery took the claim over,
 * the fence matches nothing and the seats are never written. If the takeover
 * happens while this transaction runs, MongoDB aborts one of the two writes to
 * the line row, which rolls back that side's seats. So a line's seats commit
 * at most once, however slow the delivery that claimed it.
 */
export const fulfillClaimedInvoiceLine = (
  key: InvoiceKey,
  lineKey: string,
  claimedAt: Date,
  createSeats: (tx: Prisma.TransactionClient) => Promise<number>,
) =>
  db.$transaction(async (tx) => {
    const { count } = await tx.invoiceLineFulfillment.updateMany({
      where: { ...key, lineKey, claimedAt, fulfilledAt: null },
      data: { fulfilledAt: new Date() },
    });
    if (count === 0) {
      throw new DomainError(
        `Invoice ${key.stripeInvoiceId} line ${lineKey} was claimed by another delivery`,
      );
    }
    return createSeats(tx);
  });

/**
 * Gives a claim back after a failed attempt, so the retry does not wait for
 * the lease. Fenced on the caller's token, so a late release never drops a
 * claim another delivery has since taken over.
 */
export const releaseInvoiceLine = async (
  key: InvoiceKey,
  lineKey: string,
  claimedAt: Date,
) => {
  await db.invoiceLineFulfillment.deleteMany({
    where: { ...key, lineKey, claimedAt, fulfilledAt: null },
  });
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
