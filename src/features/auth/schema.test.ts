import { describe, expect, it } from "vitest";
import { acceptInvitationSchema } from "@/features/auth/schema";

const base = {
  email: "invitee@example.com",
  password: "supersecret",
  confirmPassword: "supersecret",
};

describe("acceptInvitationSchema", () => {
  it("accepts a valid invitation code", () => {
    const result = acceptInvitationSchema.safeParse({
      ...base,
      code: "K7P49XQM",
    });
    expect(result.success).toBe(true);
  });

  it("normalizes a hand-typed code to trimmed uppercase", () => {
    const result = acceptInvitationSchema.safeParse({
      ...base,
      code: "  k7p49xqm ",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.code).toBe("K7P49XQM");
    }
  });

  it("rejects an empty code", () => {
    const result = acceptInvitationSchema.safeParse({ ...base, code: "" });
    expect(result.success).toBe(false);
  });

  it("rejects mismatched passwords", () => {
    const result = acceptInvitationSchema.safeParse({
      ...base,
      confirmPassword: "different1",
      code: "K7P49XQM",
    });
    expect(result.success).toBe(false);
  });
});
