import { Prisma } from "@prisma/client";
import db from "@/lib/db";
import { DomainError } from "@/lib/errors";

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

export const ensureInvoiceFulfillment = async (key: InvoiceKey) => {
  try {
    await db.invoiceFulfillment.create({ data: { ...key, markedAt: null } });
  } catch (error) {
    if (!isUniqueConstraintError(error)) {
      throw error;
    }
  }
};

// Cloud Run ends a request after 5 minutes, so an older claim belongs to a
// delivery that died. Stripe retries for up to 3 days, so a later retry takes
// the line over.
export const INVOICE_LINE_LEASE_MS = 10 * 60 * 1000;

export type InvoiceLineClaim =
  | { status: "claimed"; claimedAt: Date }
  | { status: "fulfilled" }
  | { status: "held" };

// A row without `claimedAt` predates the lease and leases from `createdAt`.
// In MongoDB a missing field does not match a `null` filter, hence `isSet`.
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
        { claimedAt: { isSet: false }, createdAt: { lt: expired } },
        { claimedAt: null, createdAt: { lt: expired } },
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

export const releaseInvoiceLine = async (
  key: InvoiceKey,
  lineKey: string,
  claimedAt: Date,
) => {
  await db.invoiceLineFulfillment.deleteMany({
    where: { ...key, lineKey, claimedAt, fulfilledAt: null },
  });
};

export const claimInvoiceFulfilledMarker = async (key: InvoiceKey) => {
  const claimedAt = new Date();
  const result = await db.invoiceFulfillment.updateMany({
    where: { ...key, markedAt: null },
    data: { markedAt: claimedAt },
  });

  return result.count === 1 ? claimedAt : null;
};

export const releaseInvoiceFulfilledMarker = async (
  key: InvoiceKey,
  claimedAt: Date,
) => {
  await db.invoiceFulfillment.updateMany({
    where: { ...key, markedAt: claimedAt },
    data: { markedAt: null },
  });
};
