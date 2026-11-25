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

export function expiresAtFor(
  assignedAt: Date,
  durationDays: number | null,
): Date | null {
  if (durationDays === null) {
    return null;
  }

  return new Date(assignedAt.getTime() + durationDays * 86_400_000);
}

export function isSeatExpired(
  seat: { expiresAt: Date | null },
  now = new Date(),
): boolean {
  return seat.expiresAt !== null && seat.expiresAt <= now;
}

export type SeatState = "available" | "assigned" | "expired";

export type SeatStateFields = {
  learnerId: string | null;
  assignedAt: Date | null;
  expiresAt: Date | null;
};

export type AvailableSeat<T extends SeatStateFields> = T & {
  state: "available";
};

export type AssignedSeat<T extends SeatStateFields> = Omit<
  T,
  "learnerId" | "assignedAt"
> & {
  state: "assigned";
  learnerId: string;
  assignedAt: Date;
};

export type ExpiredSeat<T extends SeatStateFields> = Omit<T, "expiresAt"> & {
  state: "expired";
  expiresAt: Date;
};

export type ClassifiedSeat<T extends SeatStateFields> =
  | AvailableSeat<T>
  | AssignedSeat<T>
  | ExpiredSeat<T>;

export type SeatPartition<T extends SeatStateFields> = {
  available: AvailableSeat<T>[];
  assigned: AssignedSeat<T>[];
  expired: ExpiredSeat<T>[];
};

export type SeatCounts = {
  total: number;
  assigned: number;
  expired: number;
  unassigned: number;
};

export function seatState(seat: SeatStateFields, now = new Date()): SeatState {
  if (isSeatExpired(seat, now)) {
    return "expired";
  }

  return seat.learnerId && seat.assignedAt ? "assigned" : "available";
}

export function classifySeat<T extends SeatStateFields>(
  seat: T,
  now = new Date(),
): ClassifiedSeat<T> {
  const state = seatState(seat, now);

  if (state === "expired" && seat.expiresAt !== null) {
    return { ...seat, state, expiresAt: seat.expiresAt };
  }

  if (state === "assigned" && seat.learnerId && seat.assignedAt) {
    return {
      ...seat,
      state,
      learnerId: seat.learnerId,
      assignedAt: seat.assignedAt,
    };
  }

  return { ...seat, state: "available" };
}

export function classifySeats<T extends SeatStateFields>(
  seats: readonly T[],
  now = new Date(),
): ClassifiedSeat<T>[] {
  return seats.map((seat) => classifySeat(seat, now));
}

export function partitionSeats<T extends SeatStateFields>(
  seats: readonly ClassifiedSeat<T>[],
): SeatPartition<T> {
  const available: AvailableSeat<T>[] = [];
  const assigned: AssignedSeat<T>[] = [];
  const expired: ExpiredSeat<T>[] = [];

  for (const seat of seats) {
    switch (seat.state) {
      case "available":
        available.push(seat);
        break;
      case "assigned":
        assigned.push(seat);
        break;
      case "expired":
        expired.push(seat);
        break;
    }
  }

  return { available, assigned, expired };
}

export function countSeatStates(
  seats: readonly SeatStateFields[],
  now = new Date(),
): SeatCounts {
  let assigned = 0;
  let expired = 0;
  let unassigned = 0;

  for (const seat of seats) {
    switch (seatState(seat, now)) {
      case "assigned":
        assigned += 1;
        break;
      case "expired":
        expired += 1;
        break;
      case "available":
        unassigned += 1;
        break;
    }
  }

  return {
    total: seats.length,
    assigned,
    expired,
    unassigned,
  };
}
