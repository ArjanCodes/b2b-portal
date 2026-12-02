import type { Organization } from "@prisma/client";
import { Hono } from "hono";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { authMiddleware } from "@/api/middleware/v0/auth";
import type { Env } from "@/api/types";
import EmailVerificationPage from "@/app/auth/email-verification/page";
import RootPage from "@/app/page";
import { getOrganizationById } from "@/features/organizations/db";
import { TWO_FACTOR_REQUIRED_MESSAGE } from "@/lib/auth/policy";
import {
  redirectIfAuthenticated,
  requireActiveOrganization,
  requireOrganization,
  requireOrganizationAdmin,
  requireSysAdmin,
  requireUser,
} from "@/lib/auth/rsc";
import type { AuthedSession } from "@/lib/auth/session";
import {
  getCurrentSession,
  validateApiCredentialsSession,
} from "@/lib/auth/session";
import {
  activeOrganizationActionClient,
  activeOrganizationAdminActionClient,
  authActionClient,
  organizationActionClient,
  organizationAdminActionClient,
  sysAdminActionClient,
} from "@/lib/safe-action";

class RedirectSignal extends Error {
  readonly digest: string;
  constructor(readonly destination: string) {
    super(`NEXT_REDIRECT:${destination}`);
    this.digest = `NEXT_REDIRECT;replace;${destination};307;`;
  }
}

vi.mock("next/headers", () => ({ headers: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((destination: string) => {
    throw new RedirectSignal(destination);
  }),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));
vi.mock("@/features/organizations/db", () => ({
  getOrganizationById: vi.fn(),
}));
vi.mock("@/lib/auth/session", () => ({
  getCurrentSession: vi.fn(),
  validateApiCredentialsSession: vi.fn(),
}));
vi.mock("@/lib/helpers/logger", () => ({
  logger: { error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

const mockGetCurrentSession = vi.mocked(getCurrentSession);
const mockValidateApiCredentials = vi.mocked(validateApiCredentialsSession);
const mockGetOrganizationById = vi.mocked(getOrganizationById);

const activeOrg = {
  id: "org_1",
  status: "ACTIVE",
} as unknown as Organization;

const makeSession = ({
  twoFactorEnabled,
  twoFactorVerified,
  impersonatedBy = null,
  isSysAdmin = false,
  emailVerified = true,
}: {
  twoFactorEnabled: boolean;
  twoFactorVerified: boolean;
  impersonatedBy?: string | null;
  isSysAdmin?: boolean;
  emailVerified?: boolean;
}) =>
  ({
    user: {
      id: "user_1",
      emailVerified,
      twoFactorEnabled,
      isSysAdmin,
      role: "ADMIN",
      organizationId: "org_1",
    },
    session: {
      id: "session_1",
      twoFactorVerified,
      impersonatedBy,
    },
  }) as unknown as AuthedSession;

const pendingTwoFactorSession = (isSysAdmin = false) =>
  makeSession({
    twoFactorEnabled: true,
    twoFactorVerified: false,
    isSysAdmin,
  });

const verifiedTwoFactorSession = (isSysAdmin = false) =>
  makeSession({
    twoFactorEnabled: true,
    twoFactorVerified: true,
    isSysAdmin,
  });

const impersonatedTwoFactorSession = (isSysAdmin = false) =>
  makeSession({
    twoFactorEnabled: true,
    twoFactorVerified: false,
    impersonatedBy: "sysadmin_1",
    isSysAdmin,
  });

const expectRedirectTo = async (
  run: () => Promise<unknown>,
  destination: string,
) => {
  await expect(run()).rejects.toThrow(new RedirectSignal(destination));
};

const createProtectedApiApp = () => {
  const app = new Hono<Env>();
  const handler = vi.fn((c) =>
    c.json({ organizationId: c.get("organization").id }, 200),
  );
  app.use("/v0/*", authMiddleware);
  app.get("/v0/learners", handler);
  return { app, handler };
};

beforeEach(() => {
  vi.clearAllMocks();
  mockGetOrganizationById.mockResolvedValue(activeOrg);
});

describe("pending-2FA sessions are blocked at every auth gate", () => {
  describe("RSC page gates", () => {
    it.each([
      ["requireUser", () => requireUser(), false],
      ["requireOrganization", () => requireOrganization(), false],
      ["requireActiveOrganization", () => requireActiveOrganization(), false],
      ["requireOrganizationAdmin", () => requireOrganizationAdmin(), false],
      ["requireSysAdmin", () => requireSysAdmin(), true],
      ["redirectIfAuthenticated", () => redirectIfAuthenticated(), false],
      ["root page", () => RootPage(), false],
      ["email verification page", () => EmailVerificationPage(), false],
    ] as const)(
      "%s redirects a pending-2FA session to /auth/login/2fa",
      async (_name, run, isSysAdmin) => {
        mockGetCurrentSession.mockResolvedValue(
          pendingTwoFactorSession(isSysAdmin),
        );

        await expectRedirectTo(run, "/auth/login/2fa");
      },
    );

    it("allows verified-2FA and impersonated sessions through all RSC gates", async () => {
      for (const session of [
        verifiedTwoFactorSession(true),
        impersonatedTwoFactorSession(true),
      ]) {
        mockGetCurrentSession.mockResolvedValue(session);

        await expect(requireUser()).resolves.toBe(session);
        await expect(requireOrganization()).resolves.toMatchObject({
          user: session.user,
          organization: activeOrg,
        });
        await expect(requireActiveOrganization()).resolves.toMatchObject({
          user: session.user,
          organization: activeOrg,
        });
        await expect(requireOrganizationAdmin()).resolves.toMatchObject({
          user: session.user,
          organization: activeOrg,
        });
        await expect(requireSysAdmin()).resolves.toBe(session);
      }
    });
  });

  describe("server action clients", () => {
    const actionClients = [
      [
        "authActionClient",
        (handler: () => Promise<{ ok: boolean }>) =>
          authActionClient.action(handler)(),
        false,
      ],
      [
        "organizationActionClient",
        (handler: () => Promise<{ ok: boolean }>) =>
          organizationActionClient.action(handler)(),
        false,
      ],
      [
        "activeOrganizationActionClient",
        (handler: () => Promise<{ ok: boolean }>) =>
          activeOrganizationActionClient.action(handler)(),
        false,
      ],
      [
        "organizationAdminActionClient",
        (handler: () => Promise<{ ok: boolean }>) =>
          organizationAdminActionClient.action(handler)(),
        false,
      ],
      [
        "activeOrganizationAdminActionClient",
        (handler: () => Promise<{ ok: boolean }>) =>
          activeOrganizationAdminActionClient.action(handler)(),
        false,
      ],
      [
        "sysAdminActionClient",
        (handler: () => Promise<{ ok: boolean }>) =>
          sysAdminActionClient.action(handler)(),
        true,
      ],
    ] as const;

    it.each(actionClients)(
      "%s rejects a pending-2FA session without running the handler",
      async (_name, runAction, isSysAdmin) => {
        mockGetCurrentSession.mockResolvedValue(
          pendingTwoFactorSession(isSysAdmin),
        );
        const handler = vi.fn(async () => ({ ok: true }));

        const result = await runAction(handler);

        expect(result?.serverError).toBe(TWO_FACTOR_REQUIRED_MESSAGE);
        expect(handler).not.toHaveBeenCalled();
      },
    );

    it.each(actionClients)(
      "%s accepts verified-2FA and impersonated sessions",
      async (_name, runAction, isSysAdmin) => {
        for (const session of [
          verifiedTwoFactorSession(isSysAdmin),
          impersonatedTwoFactorSession(isSysAdmin),
        ]) {
          mockGetCurrentSession.mockResolvedValue(session);
          const handler = vi.fn(async () => ({ ok: true }));

          const result = await runAction(handler);

          expect(result?.serverError).toBeUndefined();
          expect(result?.data).toEqual({ ok: true });
          expect(handler).toHaveBeenCalledTimes(1);
        }
      },
    );
  });

  describe("API browser-session middleware", () => {
    it("refuses a pending-2FA browser session with 401 without calling the route", async () => {
      mockGetCurrentSession.mockResolvedValue(pendingTwoFactorSession());
      const { app, handler } = createProtectedApiApp();

      const res = await app.request("/v0/learners");

      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({
        message: TWO_FACTOR_REQUIRED_MESSAGE,
      });
      expect(handler).not.toHaveBeenCalled();
    });

    it("allows a verified-2FA browser session", async () => {
      mockGetCurrentSession.mockResolvedValue(verifiedTwoFactorSession());
      const { app, handler } = createProtectedApiApp();

      const res = await app.request("/v0/learners");

      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ organizationId: "org_1" });
      expect(handler).toHaveBeenCalledTimes(1);
    });

    it("allows an impersonated browser session even when target has 2FA enabled", async () => {
      mockGetCurrentSession.mockResolvedValue(impersonatedTwoFactorSession());
      const { app, handler } = createProtectedApiApp();

      const res = await app.request("/v0/learners");

      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ organizationId: "org_1" });
      expect(handler).toHaveBeenCalledTimes(1);
    });

    it("leaves API key requests unaffected when no browser session exists", async () => {
      mockGetCurrentSession.mockResolvedValue(null);
      mockValidateApiCredentials.mockResolvedValue(activeOrg);
      const { app, handler } = createProtectedApiApp();

      const res = await app.request("/v0/learners", {
        headers: {
          "X-APP-ID": "app_1",
          "X-API-KEY": "secret_key",
        },
      });

      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ organizationId: "org_1" });
      expect(handler).toHaveBeenCalledTimes(1);
    });
  });
});
