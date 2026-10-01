/**
 * Reads `duration_days` off a product's metadata, whether that's a Stripe
 * product's raw metadata or a synced `Course.metadata` JSON value. Only a
 * positive integer is a term; anything else (missing, empty, `-1`, malformed,
 * non-object) means infinite (`null`). Never throws: malformed metadata must
 * never block fulfillment.
 */
export function parseDurationDays(metadata: unknown): number | null {
  if (typeof metadata !== "object" || metadata === null) {
    return null;
  }

  if (!("duration_days" in metadata)) {
    return null;
  }

  const parsed = Number(metadata.duration_days);

  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

/**
 * The expiry timestamp for a seat assigned at `assignedAt` with `durationDays`.
 * `null` duration means infinite, so the expiry is always `null`.
 */
export function expiresAtFor(
  assignedAt: Date,
  durationDays: number | null,
): Date | null {
  if (durationDays === null) {
    return null;
  }

  return new Date(assignedAt.getTime() + durationDays * 86_400_000);
}

/**
 * A seat is expired once its (set) expiry has passed. An infinite seat
 * (`expiresAt: null`) never expires.
 */
export function isSeatExpired(
  seat: { expiresAt: Date | null },
  now = new Date(),
): boolean {
  return seat.expiresAt !== null && seat.expiresAt <= now;
}

export type SeatState = "available" | "assigned" | "expired";

/**
 * The derived state of a seat. Expiry takes priority: an expired seat still
 * carries its learner and assignment fields as auditable history, but reads
 * as `"expired"`, never `"assigned"`.
 */
export function seatState(
  seat: {
    learnerId: string | null;
    assignedAt: Date | null;
    expiresAt: Date | null;
  },
  now = new Date(),
): SeatState {
  if (isSeatExpired(seat, now)) {
    return "expired";
  }

  return seat.learnerId && seat.assignedAt ? "assigned" : "available";
}
