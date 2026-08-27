/**
 * Human-readable access term for a course, derived from its duration in days.
 * `null` means infinite. Exact multiples of 365 read as years; anything else
 * reads as a day count.
 */
export function termLabel(durationDays: number | null): string {
  if (durationDays === null) {
    return "Lifetime access";
  }

  if (durationDays % 365 === 0) {
    const years = durationDays / 365;
    return `${years}-year access`;
  }

  return `${durationDays}-day access`;
}
