import { SeatUnassignmentError, unassignSeat } from "@/features/seats/core";
import { DomainError } from "@/lib/errors";

const UNDO_ERROR_MESSAGES: Partial<
  Record<SeatUnassignmentError["reason"], string>
> = {
  grace_period_expired: "This assignment can no longer be undone.",
  expired: "This seat has expired.",
  failed: "Something went wrong. The assignment was not undone.",
};

export async function undoSeatAssignment(
  params: Parameters<typeof unassignSeat>[0],
) {
  try {
    return await unassignSeat(params);
  } catch (error) {
    const message =
      error instanceof SeatUnassignmentError
        ? UNDO_ERROR_MESSAGES[error.reason]
        : undefined;

    throw message ? new DomainError(message) : error;
  }
}
