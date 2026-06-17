import { describe, expect, it } from "vitest";
import { readableCode } from "./crypto";

const UNAMBIGUOUS = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]+$/;

describe("readableCode", () => {
  it("defaults to 8 characters", () => {
    expect(readableCode()).toHaveLength(8);
  });

  it("honors an explicit length", () => {
    expect(readableCode(12)).toHaveLength(12);
  });

  it("only uses the unambiguous uppercase alphabet (no 0/O/1/I/L)", () => {
    for (let i = 0; i < 200; i++) {
      const code = readableCode();
      expect(code).toMatch(UNAMBIGUOUS);
      expect(code).not.toMatch(/[01OIL]/);
    }
  });

  it("does not collide across many generations", () => {
    const codes = new Set(Array.from({ length: 1000 }, () => readableCode()));
    expect(codes.size).toBe(1000);
  });
});
