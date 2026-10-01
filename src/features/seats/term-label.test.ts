import { describe, expect, it } from "vitest";
import { termLabel } from "@/features/seats/term-label";

describe("termLabel", () => {
  it("returns lifetime access for null", () => {
    expect(termLabel(null)).toBe("Lifetime access");
  });

  it("returns 1-year access for 365", () => {
    expect(termLabel(365)).toBe("1-year access");
  });

  it("returns 2-year access for 730", () => {
    expect(termLabel(730)).toBe("2-year access");
  });

  it("returns 90-day access for 90", () => {
    expect(termLabel(90)).toBe("90-day access");
  });

  it("returns 1-day access for 1", () => {
    expect(termLabel(1)).toBe("1-day access");
  });

  it("returns 400-day access for 400", () => {
    expect(termLabel(400)).toBe("400-day access");
  });
});
