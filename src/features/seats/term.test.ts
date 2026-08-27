import { describe, expect, it } from "vitest";
import { expiresAtFor, parseDurationDays } from "@/features/seats/term";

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
