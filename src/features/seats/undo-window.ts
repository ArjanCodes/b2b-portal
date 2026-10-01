import { config } from "@/config";

const HOUR_MS = 60 * 60 * 1000;

export const undoWindowHours = config.seats.gracePeriodHours;

export function undoDeadline(assignedAt: Date): Date {
  return new Date(assignedAt.getTime() + undoWindowHours * HOUR_MS);
}

/**
 * Whether an assignment can still be undone. Mirrors the check in
 * `unassignSeat`: the window closes only once `now` is strictly past the
 * deadline.
 */
export function canUndoAssignment(assignedAt: Date, now = new Date()): boolean {
  return undoDeadline(assignedAt) >= now;
}

export function undoTimeLeftLabel(assignedAt: Date, now = new Date()): string {
  const hours = Math.floor(
    (undoDeadline(assignedAt).getTime() - now.getTime()) / HOUR_MS,
  );

  if (hours >= 2) {
    return `${hours} hours to undo`;
  }

  if (hours === 1) {
    return "1 hour to undo";
  }

  return "Less than 1 hour to undo";
}
