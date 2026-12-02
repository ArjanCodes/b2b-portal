import { describe, expect, it } from "vitest";
import { portBlockFor } from "./sandbox";

const paths = Array.from(
  { length: 200 },
  (_, index) => `/work/b2b-portal/worktree-${index}`,
);

describe("portBlockFor", () => {
  it("gives the same block for the same path", () => {
    expect(portBlockFor(paths[0])).toBe(portBlockFor(paths[0]));
  });

  it("stays a multiple of 20 in the b2b-portal half, above Eggflame's", () => {
    for (const root of paths) {
      const block = portBlockFor(root);
      expect(block % 20).toBe(0);
      expect(block).toBeGreaterThanOrEqual(34_000);
      expect(block).toBeLessThanOrEqual(47_980);
    }
  });

  it("spreads different paths over different blocks", () => {
    expect(new Set(paths.map(portBlockFor)).size).toBeGreaterThan(100);
  });
});
