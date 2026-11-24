import type { SeatAssignmentOutcome } from "@/features/seats/core";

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
