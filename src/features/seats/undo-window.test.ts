import { describe, expect, it } from "vitest";
import {
  canUndoAssignment,
  undoTimeLeftLabel,
} from "@/features/seats/undo-window";

const HOUR = 60 * 60 * 1000;
const assignedAt = new Date("2026-01-01T00:00:00Z");
const at = (ms: number) => new Date(assignedAt.getTime() + ms);

describe("canUndoAssignment", () => {
  it("is true right after assignment", () => {
    expect(canUndoAssignment(assignedAt, at(0))).toBe(true);
  });

  it("is still true exactly at the 24 hour boundary", () => {
    expect(canUndoAssignment(assignedAt, at(24 * HOUR))).toBe(true);
  });

  it("is false one millisecond past the boundary", () => {
    expect(canUndoAssignment(assignedAt, at(24 * HOUR + 1))).toBe(false);
  });
});

describe("undoTimeLeftLabel", () => {
  it("shows whole hours rounded down", () => {
    expect(undoTimeLeftLabel(assignedAt, at(0))).toBe("24 hours to undo");
    expect(undoTimeLeftLabel(assignedAt, at(30 * 60 * 1000))).toBe(
      "23 hours to undo",
    );
  });

  it("shows 2 hours to undo with exactly two hours remaining", () => {
    expect(undoTimeLeftLabel(assignedAt, at(22 * HOUR))).toBe(
      "2 hours to undo",
    );
  });

  it("shows 1 hour to undo between one and two hours remaining", () => {
    expect(undoTimeLeftLabel(assignedAt, at(22 * HOUR + 1))).toBe(
      "1 hour to undo",
    );
    expect(undoTimeLeftLabel(assignedAt, at(23 * HOUR))).toBe("1 hour to undo");
  });

  it("shows less than 1 hour to undo in the final hour", () => {
    expect(undoTimeLeftLabel(assignedAt, at(23 * HOUR + 1))).toBe(
      "Less than 1 hour to undo",
    );
    expect(undoTimeLeftLabel(assignedAt, at(24 * HOUR))).toBe(
      "Less than 1 hour to undo",
    );
  });
});
