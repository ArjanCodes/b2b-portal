import { describe, expect, it } from "vitest";
import {
  expiresAtFor,
  isSeatExpired,
  parseDurationDays,
  seatState,
} from "@/features/seats/term";

describe("parseDurationDays", () => {
  it("returns null when metadata is missing", () => {
    expect(parseDurationDays(null)).toBeNull();
    expect(parseDurationDays(undefined)).toBeNull();
  });

  it("returns null when duration_days is missing", () => {
    expect(parseDurationDays({})).toBeNull();
  });

  it("returns null for an empty string", () => {
    expect(parseDurationDays({ duration_days: "" })).toBeNull();
  });

  it("returns null for -1", () => {
    expect(parseDurationDays({ duration_days: "-1" })).toBeNull();
  });

  it("returns null for 0", () => {
    expect(parseDurationDays({ duration_days: "0" })).toBeNull();
  });

  it("returns null for a non-numeric string", () => {
    expect(parseDurationDays({ duration_days: "abc" })).toBeNull();
    expect(parseDurationDays({ duration_days: "  " })).toBeNull();
  });

  it("returns null for a non-integer number", () => {
    expect(parseDurationDays({ duration_days: "1.5" })).toBeNull();
  });

  it("returns the parsed value for 365", () => {
    expect(parseDurationDays({ duration_days: "365" })).toBe(365);
  });

  it("returns the parsed value for 90", () => {
    expect(parseDurationDays({ duration_days: "90" })).toBe(90);
  });

  it("returns the parsed value for a JSON number", () => {
    expect(parseDurationDays({ duration_days: 365 })).toBe(365);
  });

  it("returns the parsed value for a JSON string", () => {
    expect(parseDurationDays({ duration_days: "365" })).toBe(365);
  });

  it("returns null for a non-object metadata value", () => {
    expect(parseDurationDays("x")).toBeNull();
    expect(parseDurationDays([])).toBeNull();
  });
});

describe("expiresAtFor", () => {
  const assignedAt = new Date("2026-01-01T00:00:00.000Z");

  it("returns null for infinite (null) duration", () => {
    expect(expiresAtFor(assignedAt, null)).toBeNull();
  });

  it("returns assignedAt plus 365 days", () => {
    expect(expiresAtFor(assignedAt, 365)).toEqual(
      new Date("2027-01-01T00:00:00.000Z"),
    );
  });

  it("returns assignedAt plus 90 days", () => {
    expect(expiresAtFor(assignedAt, 90)).toEqual(
      new Date("2026-04-01T00:00:00.000Z"),
    );
  });
});

describe("isSeatExpired", () => {
  const now = new Date("2026-06-01T00:00:00.000Z");

  it("returns false when expiresAt is null", () => {
    expect(isSeatExpired({ expiresAt: null }, now)).toBe(false);
  });

  it("returns false when expiresAt is in the future", () => {
    expect(
      isSeatExpired({ expiresAt: new Date("2026-06-02T00:00:00.000Z") }, now),
    ).toBe(false);
  });

  it("returns true when expiresAt is in the past", () => {
    expect(
      isSeatExpired({ expiresAt: new Date("2026-05-31T00:00:00.000Z") }, now),
    ).toBe(true);
  });

  it("returns true when expiresAt equals now (the boundary)", () => {
    expect(isSeatExpired({ expiresAt: now }, now)).toBe(true);
  });
});

describe("seatState", () => {
  const now = new Date("2026-06-01T00:00:00.000Z");

  it("returns available for a seat with no learner and no expiry", () => {
    expect(
      seatState({ learnerId: null, assignedAt: null, expiresAt: null }, now),
    ).toBe("available");
  });

  it("returns assigned for a seat with a learner and a future expiry", () => {
    expect(
      seatState(
        {
          learnerId: "learner_1",
          assignedAt: new Date("2026-01-01T00:00:00.000Z"),
          expiresAt: new Date("2026-06-02T00:00:00.000Z"),
        },
        now,
      ),
    ).toBe("assigned");
  });

  it("returns assigned for a seat with a learner and no expiry (infinite)", () => {
    expect(
      seatState(
        {
          learnerId: "learner_1",
          assignedAt: new Date("2026-01-01T00:00:00.000Z"),
          expiresAt: null,
        },
        now,
      ),
    ).toBe("assigned");
  });

  it("returns expired for a seat whose expiry has passed, even though it still carries a learner", () => {
    expect(
      seatState(
        {
          learnerId: "learner_1",
          assignedAt: new Date("2025-06-01T00:00:00.000Z"),
          expiresAt: new Date("2026-05-31T00:00:00.000Z"),
        },
        now,
      ),
    ).toBe("expired");
  });

  it("returns expired exactly at the boundary", () => {
    expect(
      seatState(
        {
          learnerId: "learner_1",
          assignedAt: new Date("2025-06-01T00:00:00.000Z"),
          expiresAt: now,
        },
        now,
      ),
    ).toBe("expired");
  });
});
