import type { Organization, OrganizationStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import type { Session, User } from "@/lib/auth/core";
import {
  homeRouteFor,
  isActiveOrg,
  isOrganizationAdmin,
  isTwoFactorPending,
  isVerifiedOrImpersonating,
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

describe("isOrganizationAdmin", () => {
  it("is true for an ADMIN role user", () => {
    expect(isOrganizationAdmin({ role: "ADMIN" })).toBe(true);
  });

  it("is false for a USER role user", () => {
    expect(isOrganizationAdmin({ role: "USER" })).toBe(false);
  });
});
