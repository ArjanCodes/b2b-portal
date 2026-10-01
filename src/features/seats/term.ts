/**
 * Reads `duration_days` off a Stripe product's metadata. Only a positive
 * integer is a term; anything else (missing, empty, `-1`, malformed) means
 * infinite (`null`). Never throws: malformed metadata must never block
 * fulfillment.
 */
export function parseDurationDays(
  metadata: Record<string, string> | null | undefined,
): number | null {
  const parsed = Number(metadata?.duration_days);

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
