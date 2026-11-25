import type { Organization, OrganizationStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import type { Session, User } from "@/lib/auth/core";
import {
  afterLoginRoute,
  homeRouteFor,
  isActiveOrg,
  isOrganizationAdmin,
  isTwoFactorPending,
  isVerifiedOrImpersonating,
  safeReturnPath,
  withReturnPath,
} from "@/lib/auth/policy";

const makeUser = (emailVerified: boolean, twoFactorEnabled = false): User =>
  ({ id: "user_1", emailVerified, twoFactorEnabled }) as unknown as User;

const makeSession = (
  impersonatedBy?: string,
  twoFactorVerified = false,
): Session =>
  ({
    id: "session_1",
    userId: "user_1",
    impersonatedBy,
    twoFactorVerified,
  }) as unknown as Session;

const makeOrg = (status: OrganizationStatus): Organization =>
  ({ id: "org_1", status }) as unknown as Organization;

describe("isVerifiedOrImpersonating", () => {
  it("allows a verified user with no impersonation", () => {
    expect(isVerifiedOrImpersonating(makeUser(true), makeSession())).toBe(true);
  });

  it("blocks an unverified user with no impersonation", () => {
    expect(isVerifiedOrImpersonating(makeUser(false), makeSession())).toBe(
      false,
    );
  });

  it("allows an unverified user when the session is impersonated", () => {
    expect(
      isVerifiedOrImpersonating(makeUser(false), makeSession("admin_1")),
    ).toBe(true);
  });

  it("allows an unverified user impersonated by their own id (self edge)", () => {
    expect(
      isVerifiedOrImpersonating(makeUser(false), makeSession("user_1")),
    ).toBe(true);
  });

  it("allows a verified user regardless of impersonation", () => {
    expect(
      isVerifiedOrImpersonating(makeUser(true), makeSession("admin_1")),
    ).toBe(true);
  });
});

describe("isTwoFactorPending", () => {
  it("is false when two-factor authentication is disabled", () => {
    expect(isTwoFactorPending(makeUser(true, false), makeSession())).toBe(
      false,
    );
  });

  it("is true when 2FA is enabled and the session is not verified", () => {
    expect(isTwoFactorPending(makeUser(true, true), makeSession())).toBe(true);
  });

  it("is false when 2FA is enabled and the session is verified", () => {
    expect(
      isTwoFactorPending(makeUser(true, true), makeSession(undefined, true)),
    ).toBe(false);
  });

  it("is false when 2FA is enabled and the session is impersonated", () => {
    expect(
      isTwoFactorPending(makeUser(true, true), makeSession("admin_1", false)),
    ).toBe(false);
  });
});

describe("isActiveOrg", () => {
  it("is true for an active organization", () => {
    expect(isActiveOrg(makeOrg("ACTIVE"))).toBe(true);
  });

  it("is false for a pending organization", () => {
    expect(isActiveOrg(makeOrg("PENDING"))).toBe(false);
  });

  it("is false for a disabled organization", () => {
    expect(isActiveOrg(makeOrg("DISABLED"))).toBe(false);
  });

  it("is false for an absent organization", () => {
    expect(isActiveOrg(null)).toBe(false);
  });
});

describe("homeRouteFor", () => {
  it("sends a sys admin to the admin dashboard", () => {
    expect(homeRouteFor({ isSysAdmin: true } as unknown as User)).toBe(
      "/admin",
    );
  });

  it("sends any other user to the customer dashboard", () => {
    expect(homeRouteFor({ isSysAdmin: false } as unknown as User)).toBe(
      "/dashboard",
    );
  });
});

describe("safeReturnPath", () => {
  it.each([
    [
      "/dashboard/organization/quotes?accept=qt_1",
      "/dashboard/organization/quotes?accept=qt_1",
    ],
    ["/admin", "/admin"],
    ["/dashboard#billing", "/dashboard#billing"],
    ["/dashboard/../admin", "/admin"],
  ])("keeps the same-origin path %s", (value, expected) => {
    expect(safeReturnPath(value)).toBe(expected);
  });

  it.each([
    "https://evil.example/dashboard",
    "//evil.example/dashboard",
    "/\\evil.example/dashboard",
    "/\t/evil.example",
    "\\evil.example",
    "/.//evil.example/login",
    "/..//evil.example",
    "/dashboard/..//evil.example?a=1#b",
    "/%2e//evil.example",
    "/./\\evil.example",
    "/dashboard?next=\\evil.example",
    "javascript:alert(1)",
    "dashboard",
    "",
  ])("refuses %j", (value) => {
    expect(safeReturnPath(value)).toBeNull();
  });

  it.each([undefined, null, 1, ["/dashboard"]])("refuses %j", (value) => {
    expect(safeReturnPath(value)).toBeNull();
  });
});

describe("afterLoginRoute", () => {
  it("returns to a safe path", () => {
    expect(afterLoginRoute({ isSysAdmin: false }, "/dashboard/billing")).toBe(
      "/dashboard/billing",
    );
  });

  it("falls back to the home route for an unsafe path", () => {
    expect(afterLoginRoute({ isSysAdmin: true }, "//evil.example")).toBe(
      "/admin",
    );
  });
});

describe("withReturnPath", () => {
  it("carries a safe path as next", () => {
    expect(
      withReturnPath(
        "/auth/login",
        "/dashboard/organization/quotes?decline=qt_1",
      ),
    ).toBe(
      "/auth/login?next=%2Fdashboard%2Forganization%2Fquotes%3Fdecline%3Dqt_1",
    );
  });

  it("drops an unsafe path", () => {
    expect(withReturnPath("/auth/login/2fa", "https://evil.example")).toBe(
      "/auth/login/2fa",
    );
  });
});

describe("isOrganizationAdmin", () => {
  it("is true for an ADMIN role user", () => {
    expect(isOrganizationAdmin({ role: "ADMIN" })).toBe(true);
  });

  it("is false for a USER role user", () => {
    expect(isOrganizationAdmin({ role: "USER" })).toBe(false);
  });
});
