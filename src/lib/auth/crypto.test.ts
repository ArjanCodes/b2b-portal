import { describe, expect, it } from "vitest";
import { randomString, readableCode, sha256Hex } from "./crypto";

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

describe("sha256Hex", () => {
  it("matches the hashes stored before (lowercase hex SHA-256)", () => {
    expect(sha256Hex("reset-token-abc")).toBe(
      "60aeaad7d49f6f80bda21b927e308f028e08da73519c8696fb3a908595911003",
    );
  });
});

describe("randomString", () => {
  it("draws only from the given characters, at the given length", () => {
    const value = randomString("ab", 500);
    expect(value).toMatch(/^[ab]{500}$/);
    expect(value).toContain("a");
    expect(value).toContain("b");
  });
});
