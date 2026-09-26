import { describe, expect, it } from "vitest";
import {
  assignSummary,
  canSelect,
  canSelectAll,
  seatKind,
  selectionKind,
} from "./selection";

const assigned = (id: string) => ({
  id,
  assignedAt: new Date("2026-03-03"),
  learner: { name: "Daan Vos", email: "daan@example.com" },
});

const unassigned = (id: string) => ({ id, assignedAt: null, learner: null });

describe("seatKind", () => {
  it("treats a seat with a learner as assigned", () => {
    expect(seatKind(assigned("a"))).toBe("assigned");
  });

  it("treats a seat without learner or date as unassigned", () => {
    expect(seatKind(unassigned("a"))).toBe("unassigned");
  });
});

describe("selectionKind", () => {
  const seats = [unassigned("u1"), assigned("a1"), unassigned("u2")];

  it("is null when nothing is selected", () => {
    expect(selectionKind(seats, [])).toBeNull();
  });

  it("follows the kind of the selected seats", () => {
    expect(selectionKind(seats, ["a1"])).toBe("assigned");
    expect(selectionKind(seats, ["u1", "u2"])).toBe("unassigned");
  });

  it("ignores ids that are not in the list", () => {
    expect(selectionKind(seats, ["missing"])).toBeNull();
  });
});

describe("canSelect", () => {
  it("allows any seat while nothing is selected", () => {
    expect(canSelect(assigned("a"), null)).toBe(true);
    expect(canSelect(unassigned("u"), null)).toBe(true);
  });

  it("only allows seats of the selected kind", () => {
    expect(canSelect(assigned("a"), "assigned")).toBe(true);
    expect(canSelect(unassigned("u"), "assigned")).toBe(false);
  });
});

describe("canSelectAll", () => {
  it("is false for an empty page", () => {
    expect(canSelectAll([], null)).toBe(false);
  });

  it("is true when every page seat shares one kind", () => {
    expect(canSelectAll([unassigned("u1"), unassigned("u2")], null)).toBe(true);
  });

  it("is false for a mixed page", () => {
    expect(canSelectAll([unassigned("u1"), assigned("a1")], null)).toBe(false);
  });

  it("is false when the page kind differs from the selection", () => {
    expect(canSelectAll([assigned("a1")], "unassigned")).toBe(false);
    expect(canSelectAll([assigned("a1")], "assigned")).toBe(true);
  });
});

describe("assignSummary", () => {
  it("reports a clean run", () => {
    expect(assignSummary(["assigned", "assigned", "assigned"])).toBe(
      "3 seats assigned",
    );
  });

  it("reports skipped seats", () => {
    expect(assignSummary(["assigned", "skipped", "assigned"])).toBe(
      "2 seats assigned, 1 skipped",
    );
  });

  it("uses the singular and reports failures", () => {
    expect(assignSummary(["failed", "assigned", "failed"])).toBe(
      "1 seat assigned, 2 failed",
    );
  });

  it("reports skipped and failed together", () => {
    expect(assignSummary(["skipped", "failed"])).toBe(
      "0 seats assigned, 1 skipped, 1 failed",
    );
  });
});
