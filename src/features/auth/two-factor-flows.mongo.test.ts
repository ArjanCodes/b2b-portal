import { randomBytes, randomUUID } from "node:crypto";
import { decodeHex, encodeHexLowerCase } from "@oslojs/encoding";
import type { PrismaClient } from "@prisma/client";
import { Hono } from "hono";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from "vitest";
import type { Env } from "@/api/types";
import { sha256Hex } from "@/lib/auth/crypto";
import { TWO_FACTOR_REQUIRED_MESSAGE } from "@/lib/auth/policy";
import { generateTOTP } from "@/lib/auth/totp";

class RedirectSignal extends Error {
  readonly digest: string;
  constructor(readonly destination: string) {
    super(`NEXT_REDIRECT:${destination}`);
    this.digest = `NEXT_REDIRECT;replace;${destination};307;`;
  }
}

const cookieJar = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => {
      const value = cookieJar.get(name);
      return value !== undefined ? { name, value } : undefined;
    },
    set: (name: string, value: string) => {
      if (value === "") {
        cookieJar.delete(name);
      } else {
        cookieJar.set(name, value);
      }
    },
  })),
  headers: vi.fn(async () => new Headers()),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((destination: string) => {
    throw new RedirectSignal(destination);
  }),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/integrations/scaleway", () => ({
  sendMail: vi.fn(),
}));

let replSet: MongoMemoryReplSet;
let db: PrismaClient;
let authActions: typeof import("@/features/auth/actions");
let accountActions: typeof import("@/features/account/actions");
let twoFactor: typeof import("@/lib/auth/2fa");
let emailVerification: typeof import("@/lib/auth/email-verification");
let passwordLib: typeof import("@/lib/auth/password");
let rsc: typeof import("@/lib/auth/rsc");
let safeAction: typeof import("@/lib/safe-action");
let sessionLib: typeof import("@/lib/auth/session");
let auth: typeof import("@/lib/authenticator").auth;
let apiAuth: typeof import("@/api/middleware/v0/auth");
let loggerError: MockInstance<
  typeof import("@/lib/helpers/logger").logger.error
>;

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, dbName: "two_factor_flows_test" },
  });
  process.env.DATABASE_URL = replSet.getUri("two_factor_flows_test");

  db = (await import("@/lib/db")).default;
  authActions = await import("@/features/auth/actions");
  accountActions = await import("@/features/account/actions");
  twoFactor = await import("@/lib/auth/2fa");
  emailVerification = await import("@/lib/auth/email-verification");
  passwordLib = await import("@/lib/auth/password");
  rsc = await import("@/lib/auth/rsc");
  safeAction = await import("@/lib/safe-action");
  sessionLib = await import("@/lib/auth/session");
  auth = (await import("@/lib/authenticator")).auth;
  apiAuth = await import("@/api/middleware/v0/auth");
  const { logger } = await import("@/lib/helpers/logger");
  loggerError = vi
    .spyOn(logger, "error")
    .mockImplementation(
      () => undefined as unknown as ReturnType<typeof logger.error>,
    );
}, 120_000);

afterAll(async () => {
  try {
    await db?.$disconnect();
  } finally {
    await replSet?.stop();
  }
});

beforeEach(() => {
  cookieJar.clear();
  vi.clearAllMocks();
});

afterEach(() => {
  const swallowed = loggerError.mock.calls
    .map(([message]) => String(message))
    .filter((message) =>
      /^(Best-effort step failed|Failed to record event)/.test(message),
    );
  expect(swallowed).toEqual([]);
});

const TEST_PASSWORD = "Strong-Password-123!";

async function seedUserWithOrg(options?: {
  twoFactorEnabled?: boolean;
  emailVerified?: boolean;
  isSysAdmin?: boolean;
}) {
  const secretBytes = randomBytes(20);
  const twoFactorSecret = options?.twoFactorEnabled
    ? encodeHexLowerCase(secretBytes)
    : null;

  const organization = await db.organization.create({
    data: {
      name: `Org ${randomUUID()}`,
      appId: `app_${randomUUID()}`,
      status: "ACTIVE",
      billingAddress: {
        line1: "123 Main St",
        city: "Amsterdam",
        postalCode: "1011AB",
        country: "NL",
      },
    },
  });

  const user = await db.user.create({
    data: {
      email: `user-${randomUUID()}@example.com`,
      name: "Test User",
      emailVerified: options?.emailVerified ?? true,
      passwordHash: await passwordLib.hashPassword(TEST_PASSWORD),
      organizationId: organization.id,
      twoFactorEnabled: options?.twoFactorEnabled ?? false,
      twoFactorSecret,
      isSysAdmin: options?.isSysAdmin ?? false,
    },
  });

  return { organization, user, twoFactorSecret };
}

function totpFor(secretHex: string) {
  return generateTOTP(decodeHex(secretHex), 30, 6);
}

async function callApiWithCurrentCookie() {
  const app = new Hono<Env>();
  app.use("/v0/*", apiAuth.authMiddleware);
  app.get("/v0/learners", (c) =>
    c.json({ organizationId: c.get("organization").id }, 200),
  );
  return app.request("/v0/learners");
}

async function assertAllGatesAllow(organizationId: string) {
  const rscResult = await rsc.requireActiveOrganization();
  expect(rscResult.organization.id).toBe(organizationId);

  const actionResult = await safeAction.activeOrganizationActionClient.action(
    async ({ ctx }) => ({ organizationId: ctx.organization.id }),
  )();
  expect(actionResult?.serverError).toBeUndefined();
  expect(actionResult?.data).toEqual({ organizationId });

  const apiRes = await callApiWithCurrentCookie();
  expect(apiRes.status).toBe(200);
  expect(await apiRes.json()).toEqual({ organizationId });
}

describe("2FA session lifecycle and lockout prevention", () => {
  it("blocks pending-2FA sessions at every gate until a valid TOTP code is entered", async () => {
    const { organization, user, twoFactorSecret } = await seedUserWithOrg({
      twoFactorEnabled: true,
    });

    await expect(
      authActions.loginAction({ email: user.email, password: TEST_PASSWORD }),
    ).rejects.toThrow(new RedirectSignal("/auth/login/2fa"));

    const sessionId = cookieJar.get("auth_session");
    expect(sessionId).toBeTruthy();

    await expect(rsc.requireOrganization()).rejects.toThrow(
      new RedirectSignal("/auth/login/2fa"),
    );

    const orgActionResult = await safeAction.organizationActionClient.action(
      async () => ({ ok: true }),
    )();
    expect(orgActionResult?.serverError).toBe(TWO_FACTOR_REQUIRED_MESSAGE);

    const pendingApiRes = await callApiWithCurrentCookie();
    expect(pendingApiRes.status).toBe(401);
    expect(await pendingApiRes.json()).toEqual({
      message: TWO_FACTOR_REQUIRED_MESSAGE,
    });

    await expect(
      authActions.verifyTotpAction({ code: totpFor(twoFactorSecret ?? "") }),
    ).rejects.toThrow(new RedirectSignal("/dashboard"));

    await assertAllGatesAllow(organization.id);
  });

  it("carries a same-site return path through login and the 2FA step", async () => {
    const { user, twoFactorSecret } = await seedUserWithOrg({
      twoFactorEnabled: true,
    });
    const next = "/dashboard/organization/quotes?accept=qt_1";

    await expect(
      authActions.loginAction({
        email: user.email,
        password: TEST_PASSWORD,
        next,
      }),
    ).rejects.toThrow(
      new RedirectSignal(`/auth/login/2fa?${new URLSearchParams({ next })}`),
    );

    await expect(rsc.redirectIfAuthenticated(next)).rejects.toThrow(
      new RedirectSignal(`/auth/login/2fa?${new URLSearchParams({ next })}`),
    );

    await expect(
      authActions.verifyTotpAction({
        code: totpFor(twoFactorSecret ?? ""),
        next,
      }),
    ).rejects.toThrow(new RedirectSignal(next));
  });

  it("drops an off-site return path at login and at the 2FA step", async () => {
    const { user, twoFactorSecret } = await seedUserWithOrg({
      twoFactorEnabled: true,
    });
    const next = "//evil.example/dashboard";

    await expect(
      authActions.loginAction({
        email: user.email,
        password: TEST_PASSWORD,
        next,
      }),
    ).rejects.toThrow(new RedirectSignal("/auth/login/2fa"));

    await expect(
      authActions.verifyTotpAction({
        code: totpFor(twoFactorSecret ?? ""),
        next,
      }),
    ).rejects.toThrow(new RedirectSignal("/dashboard"));
  });

  it("marks the current session verified when a user turns on 2FA", async () => {
    const { organization, user } = await seedUserWithOrg({
      twoFactorEnabled: false,
    });
    const session = await sessionLib.startSession(user.id);
    expect(session.twoFactorVerified).toBeFalsy();

    const authed = await sessionLib.getCurrentSession();
    if (!authed) {
      throw new Error("Expected active session");
    }
    await twoFactor.createTwoFactorCode(authed.user);

    const updatedUser = await db.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    const result = await accountActions.twoFactorVerifyAction({
      code: totpFor(updatedUser.twoFactorSecret ?? ""),
    });
    expect(result?.serverError).toBeUndefined();

    const [persistedUser, persistedSession] = await Promise.all([
      db.user.findUniqueOrThrow({ where: { id: user.id } }),
      db.session.findUniqueOrThrow({ where: { id: session.id } }),
    ]);
    expect(persistedUser.twoFactorEnabled).toBe(true);
    expect(persistedSession.twoFactorVerified).toBe(true);

    await assertAllGatesAllow(organization.id);
  });

  it("treats impersonated sessions as 2FA-verified when the target user has 2FA enabled", async () => {
    const { user: sysAdmin } = await seedUserWithOrg({ isSysAdmin: true });
    const { organization: targetOrg, user: targetUser } = await seedUserWithOrg(
      { twoFactorEnabled: true },
    );

    await sessionLib.startSession(sysAdmin.id);

    await expect(
      authActions.impersonateUser({ userId: targetUser.id }),
    ).rejects.toThrow(new RedirectSignal("/dashboard"));

    await assertAllGatesAllow(targetOrg.id);

    const { token: legacyToken } = await auth.createSession(targetUser.id, {
      impersonatedBy: sysAdmin.id,
      twoFactorVerified: false,
    });
    cookieJar.set("auth_session", legacyToken);

    await assertAllGatesAllow(targetOrg.id);
  });

  it("keeps a session started by password reset waiting for the 2FA code", async () => {
    const { organization, user, twoFactorSecret } = await seedUserWithOrg({
      twoFactorEnabled: true,
    });
    const rawToken = randomUUID();
    const tokenHash = sha256Hex(rawToken);
    await db.passwordResetToken.create({
      data: {
        tokenHash,
        userId: user.id,
        expiresAt: new Date(Date.now() + 60_000),
      },
    });

    const result = await authActions.changePasswordAction({
      password: "New-Password-456!",
      confirmPassword: "New-Password-456!",
      token: rawToken,
    });
    expect(result?.serverError).toBeUndefined();
    expect(result?.data).toEqual({ success: true });

    await expect(rsc.requireOrganization()).rejects.toThrow(
      new RedirectSignal("/auth/login/2fa"),
    );
    const pendingApiRes = await callApiWithCurrentCookie();
    expect(pendingApiRes.status).toBe(401);

    await expect(
      authActions.verifyTotpAction({ code: totpFor(twoFactorSecret ?? "") }),
    ).rejects.toThrow(new RedirectSignal("/dashboard"));

    await assertAllGatesAllow(organization.id);
  });

  it("marks a session started by email verification as 2FA-verified, and blocks pending-2FA sessions from verifying email", async () => {
    const { organization, user } = await seedUserWithOrg({
      twoFactorEnabled: true,
      emailVerified: false,
    });

    await sessionLib.startSession(user.id, { twoFactorVerified: false });
    const code = await emailVerification.generateEmailVerificationCode(
      user.id,
      user.email,
    );

    const blockedVerify = await authActions.verifyEmailAction({ code });
    expect(blockedVerify?.serverError).toBe(TWO_FACTOR_REQUIRED_MESSAGE);

    const blockedResend = await authActions.resendEmailVerificationAction();
    expect(blockedResend?.serverError).toBe(TWO_FACTOR_REQUIRED_MESSAGE);

    const stillUnverified = await db.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(stillUnverified.emailVerified).toBe(false);

    await sessionLib.startSession(user.id, { twoFactorVerified: true });
    const verifiedResult = await authActions.verifyEmailAction({ code });
    expect(verifiedResult?.serverError).toBeUndefined();
    expect(verifiedResult?.data).toEqual({ emailVerified: true });

    await assertAllGatesAllow(organization.id);
  });

  it("allows logout while a session is pending 2FA", async () => {
    const { user } = await seedUserWithOrg({ twoFactorEnabled: true });

    await expect(
      authActions.loginAction({ email: user.email, password: TEST_PASSWORD }),
    ).rejects.toThrow(new RedirectSignal("/auth/login/2fa"));

    const pendingSessionToken = cookieJar.get("auth_session");
    if (!pendingSessionToken) throw new Error("Expected a pending session");

    await expect(authActions.logoutAction()).rejects.toThrow(
      new RedirectSignal("/auth/login"),
    );

    expect(cookieJar.get("auth_session")).toBeUndefined();
    const deleted = await db.session.findUnique({
      where: { id: sha256Hex(pendingSessionToken) },
    });
    expect(deleted).toBeNull();
  });
});
