import type { SeatAssignmentOutcome } from "@/features/seats/core";

/**
 * The user-facing verdict of a batch whose grants partially failed: names the
 * failed learners' emails so the submitter knows exactly who to retry. Returns
 * `null` when every learner was assigned and the caller's regular success copy
 * applies.
 */
export function partialFailureMessage(
  outcomes: SeatAssignmentOutcome[] | undefined,
): string | null {
  const failedEmails = (outcomes ?? [])
    .filter((outcome) => outcome.status === "failed")
    .map((outcome) => outcome.learner.email);

  if (failedEmails.length === 0) {
    return null;
  }

  return `Could not assign seats for: ${failedEmails.join(", ")}`;
}
