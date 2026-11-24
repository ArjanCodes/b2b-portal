import type { SeatState } from "@/features/seats/term";

export type SeatKind = "assigned" | "unassigned";

export type AssignOutcome = "assigned" | "skipped" | "failed";

type SelectableSeat = {
  state: SeatState;
};

export const seatKind = (seat: SelectableSeat): SeatKind =>
  seat.state === "available" ? "unassigned" : "assigned";

export const selectionKind = (
  seats: (SelectableSeat & { id: string })[],
  selectedIds: string[],
): SeatKind | null => {
  const selected = new Set(selectedIds);
  const first = seats.find((seat) => selected.has(seat.id));

  return first ? seatKind(first) : null;
};

export const canSelect = (seat: SelectableSeat, kind: SeatKind | null) =>
  seat.state !== "expired" && (kind === null || seatKind(seat) === kind);

export const canSelectAll = (
  pageSeats: SelectableSeat[],
  kind: SeatKind | null,
) => {
  const selectable = pageSeats.filter((seat) => seat.state !== "expired");
  const [first] = selectable;

  if (!first) return false;

  const pageKind = seatKind(first);

  return (
    selectable.every((seat) => seatKind(seat) === pageKind) &&
    canSelect(first, kind)
  );
};

export const pluralizeSeats = (count: number) =>
  `${count} ${count === 1 ? "seat" : "seats"}`;

export const assignSummary = (results: AssignOutcome[]) => {
  const count = (outcome: AssignOutcome) =>
    results.filter((result) => result === outcome).length;

  const skipped = count("skipped");
  const failed = count("failed");

  return [
    `${pluralizeSeats(count("assigned"))} assigned`,
    skipped > 0 ? `${skipped} skipped` : null,
    failed > 0 ? `${failed} failed` : null,
  ]
    .filter(Boolean)
    .join(", ");
};
