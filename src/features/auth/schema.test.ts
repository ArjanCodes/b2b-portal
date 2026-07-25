import { describe, expect, it } from "vitest";
import {
  acceptInvitationSchema,
  loginSchema,
  signupSchema,
} from "@/features/auth/schema";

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

  it("lowercases the email", () => {
    const result = acceptInvitationSchema.safeParse({
      ...base,
      email: "Invitee@Example.COM",
      code: "K7P49XQM",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe("invitee@example.com");
    }
  });
});

describe("loginSchema", () => {
  it("lowercases the email so login is case-insensitive", () => {
    const result = loginSchema.safeParse({
      email: "MixedCaseUser@Example.COM",
      password: "supersecret",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe("mixedcaseuser@example.com");
    }
  });
});

describe("signupSchema", () => {
  it("rejects gmail addresses regardless of case", () => {
    const result = signupSchema.safeParse({
      email: "someone@GMAIL.com",
      name: "Someone",
      organizationName: "Acme",
      password: "supersecret",
      billingAddress: {
        line1: "1 Main St",
        city: "Sydney",
        postalCode: "2000",
        country: "AU",
      },
    });
    expect(result.success).toBe(false);
  });
});
