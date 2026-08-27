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
  expiresAt: null,
});

const unassigned = (id: string) => ({
  id,
  assignedAt: null,
  learner: null,
  expiresAt: null,
});

const expired = (id: string) => ({
  ...assigned(id),
  expiresAt: new Date("2020-01-01"),
});

const yearly = (id: string) => ({
  ...assigned(id),
  expiresAt: new Date("2999-01-01"),
});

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

  it("never allows an expired seat", () => {
    expect(canSelect(expired("e"), null)).toBe(false);
    expect(canSelect(expired("e"), "assigned")).toBe(false);
  });

  it("allows a time-limited seat that has not expired yet", () => {
    expect(canSelect(yearly("y"), "assigned")).toBe(true);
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

  it("ignores expired seats when judging the page", () => {
    expect(canSelectAll([assigned("a1"), expired("e1")], null)).toBe(true);
    expect(canSelectAll([unassigned("u1"), expired("e1")], null)).toBe(true);
  });

  it("is false for a page of only expired seats", () => {
    expect(canSelectAll([expired("e1"), expired("e2")], null)).toBe(false);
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
