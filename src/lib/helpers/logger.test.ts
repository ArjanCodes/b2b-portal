import { describe, expect, it } from "vitest";
import { redact } from "./logger";

describe("redact", () => {
  it("redacts emails and Stripe IDs in nested objects and arrays", () => {
    const meta = {
      user: { email: "jane@example.com" },
      ids: ["cus_ABCDEFGHIJKLMN"],
      count: 3,
    };

    expect(redact(meta)).toEqual({
      user: { email: "j********m" },
      ids: ["c**************N"],
      count: 3,
    });
  });

  it("redacts fields on error instances and survives circular references", () => {
    const error = Object.assign(new Error("failed"), {
      raw: { email: "jane@example.com" },
    });
    const meta: Record<string, unknown> = { error };
    meta.self = meta;

    expect(redact(meta)).toEqual({
      error: { raw: { email: "j********m" } },
      self: "[Circular]",
    });
  });

  it("leaves the caller's object unchanged", () => {
    const meta = { email: "jane@example.com" };

    redact(meta);

    expect(meta.email).toBe("jane@example.com");
  });
});
