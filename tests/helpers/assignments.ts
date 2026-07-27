/**
 * The shape of a bulk seat assignment response.
 *
 * `POST /api/v0/courses/:id/seats` answers with one entry per learner, and the
 * two entry shapes carry different fields. The guards below narrow the union
 * where a spec filters on `status`, so no assertion has to cast.
 */

/** One entry of the assignment response, one per learner the request asked for. */
export type AssignmentOutcome =
  | {
      status: "assigned";
      seat: {
        id: string;
        learner: { id: string; name: string; email: string } | null;
        assignedAt: string | null;
      };
    }
  | {
      status: "failed";
      learner: { id: string; name: string; email: string };
      reason: string;
      message: string;
    };

export type AssignedOutcome = Extract<
  AssignmentOutcome,
  { status: "assigned" }
>;

export type FailedOutcome = Extract<AssignmentOutcome, { status: "failed" }>;

/** `outcomes.filter(isAssigned)` yields the assigned entries, already narrowed. */
export const isAssigned = (
  outcome: AssignmentOutcome,
): outcome is AssignedOutcome => outcome.status === "assigned";

/** `outcomes.filter(isFailed)` yields the failed entries, already narrowed. */
export const isFailed = (
  outcome: AssignmentOutcome,
): outcome is FailedOutcome => outcome.status === "failed";
