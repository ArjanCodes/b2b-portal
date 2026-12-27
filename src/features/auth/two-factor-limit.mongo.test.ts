import { randomBytes, randomUUID } from "node:crypto";
import { decodeHex, encodeHexLowerCase } from "@oslojs/encoding";
import type { PrismaClient } from "@prisma/client";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { sha256Hex } from "@/lib/auth/crypto";
import { generateTOTP } from "@/lib/auth/totp";

class RedirectSignal extends Error {
  readonly digest: string;
  constructor(readonly destination: string) {
    super(`NEXT_REDIRECT:${destination}`);
    this.digest = `NEXT_REDIRECT;replace;${destination};307;`;
  }
}

const cookieJar = new Map<string, string>();
let clientIp = "203.0.113.1";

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
  headers: vi.fn(
    async () => new Headers({ "x-forwarded-for": `${clientIp}, 10.0.0.1` }),
  ),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((destination: string) => {
    throw new RedirectSignal(destination);
  }),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

let replSet: MongoMemoryReplSet;
let db: PrismaClient;
let authActions: typeof import("@/features/auth/actions");
let passwordLib: typeof import("@/lib/auth/password");
let TWO_FACTOR_ATTEMPT_LIMIT: number;
let TWO_FACTOR_ATTEMPT_WINDOW_MS: number;
let TWO_FACTOR_LOCKED_MESSAGE: string;
let TWO_FACTOR_WRONG_CODE_MESSAGE: string;

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, dbName: "two_factor_limit_test" },
  });
  process.env.DATABASE_URL = replSet.getUri("two_factor_limit_test");

  db = (await import("@/lib/db")).default;
  authActions = await import("@/features/auth/actions");
  passwordLib = await import("@/lib/auth/password");
  ({
    TWO_FACTOR_ATTEMPT_LIMIT,
    TWO_FACTOR_ATTEMPT_WINDOW_MS,
    TWO_FACTOR_LOCKED_MESSAGE,
    TWO_FACTOR_WRONG_CODE_MESSAGE,
  } = await import("@/features/auth/core"));
}, 120_000);

afterAll(async () => {
  try {
    await db?.$disconnect();
  } finally {
    await replSet?.stop();
  }
});

let ipCounter = 0;
function switchToNewIp() {
  ipCounter += 1;
  clientIp = `198.51.100.${ipCounter}`;
}

beforeEach(() => {
  cookieJar.clear();
  switchToNewIp();
});

const TEST_PASSWORD = "Strong-Password-123!";

async function seedTwoFactorUser() {
  const twoFactorSecret = encodeHexLowerCase(randomBytes(20));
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
      emailVerified: true,
      passwordHash: await passwordLib.hashPassword(TEST_PASSWORD),
      organizationId: organization.id,
      twoFactorEnabled: true,
      twoFactorSecret,
    },
  });
  return { user, twoFactorSecret };
}

const correctCode = (secretHex: string) =>
  generateTOTP(decodeHex(secretHex), 30, 6);

const wrongCode = (secretHex: string) =>
  String((Number(correctCode(secretHex)) + 500_000) % 1_000_000).padStart(
    6,
    "0",
  );

async function login(email: string) {
  cookieJar.clear();
  await expect(
    authActions.loginAction({ email, password: TEST_PASSWORD }),
  ).rejects.toThrow(new RedirectSignal("/auth/login/2fa"));
  const sessionToken = cookieJar.get("auth_session");
  if (!sessionToken) throw new Error("Expected a pending session");
  return sessionToken;
}

async function guessWrong(secret: string, times: number) {
  for (let i = 0; i < times; i++) {
    const result = await authActions.verifyTotpAction({
      code: wrongCode(secret),
    });
    expect(result?.serverError).toBe(TWO_FACTOR_WRONG_CODE_MESSAGE);
  }
}

async function isVerified(sessionToken: string) {
  const session = await db.session.findUniqueOrThrow({
    where: { id: sha256Hex(sessionToken) },
  });
  return session.twoFactorVerified;
}

describe("2FA wrong code limit per user", () => {
  it("refuses a correct code after the limit, also from a new IP and a new session", async () => {
    const { user, twoFactorSecret } = await seedTwoFactorUser();
    const firstSession = await login(user.email);

    await guessWrong(twoFactorSecret, TWO_FACTOR_ATTEMPT_LIMIT);

    const sameSession = await authActions.verifyTotpAction({
      code: correctCode(twoFactorSecret),
    });
    expect(sameSession?.serverError).toBe(TWO_FACTOR_LOCKED_MESSAGE);
    expect(await isVerified(firstSession)).toBe(false);

    switchToNewIp();
    const newSession = await login(user.email);
    const fromNewIpAndSession = await authActions.verifyTotpAction({
      code: correctCode(twoFactorSecret),
    });
    expect(fromNewIpAndSession?.serverError).toBe(TWO_FACTOR_LOCKED_MESSAGE);
    expect(await isVerified(newSession)).toBe(false);
  });

  it("logs in with a correct code within the limit and resets the count", async () => {
    const { user, twoFactorSecret } = await seedTwoFactorUser();
    await login(user.email);
    await guessWrong(twoFactorSecret, TWO_FACTOR_ATTEMPT_LIMIT - 1);

    const sessionToken = await login(user.email);
    await expect(
      authActions.verifyTotpAction({ code: correctCode(twoFactorSecret) }),
    ).rejects.toThrow(new RedirectSignal("/dashboard"));
    expect(await isVerified(sessionToken)).toBe(true);

    switchToNewIp();
    const nextSession = await login(user.email);
    await guessWrong(twoFactorSecret, TWO_FACTOR_ATTEMPT_LIMIT - 1);
    await expect(
      authActions.verifyTotpAction({ code: correctCode(twoFactorSecret) }),
    ).rejects.toThrow(new RedirectSignal("/dashboard"));
    expect(await isVerified(nextSession)).toBe(true);
  });

  it("accepts a correct code again once the window has passed", async () => {
    const { user, twoFactorSecret } = await seedTwoFactorUser();
    const sessionToken = await login(user.email);
    await guessWrong(twoFactorSecret, TWO_FACTOR_ATTEMPT_LIMIT);

    await db.twoFactorAttempt.updateMany({
      where: { userId: user.id },
      data: {
        attemptedAt: new Date(Date.now() - TWO_FACTOR_ATTEMPT_WINDOW_MS - 1000),
      },
    });

    await expect(
      authActions.verifyTotpAction({ code: correctCode(twoFactorSecret) }),
    ).rejects.toThrow(new RedirectSignal("/dashboard"));
    expect(await isVerified(sessionToken)).toBe(true);
  });

  it("does not extend the lock with refused tries near the end of the window", async () => {
    const { user, twoFactorSecret } = await seedTwoFactorUser();
    const sessionToken = await login(user.email);
    await guessWrong(twoFactorSecret, TWO_FACTOR_ATTEMPT_LIMIT);

    await db.twoFactorAttempt.updateMany({
      where: { userId: user.id },
      data: {
        attemptedAt: new Date(
          Date.now() - TWO_FACTOR_ATTEMPT_WINDOW_MS + 60_000,
        ),
      },
    });

    for (let i = 0; i < TWO_FACTOR_ATTEMPT_LIMIT; i++) {
      switchToNewIp();
      const refused = await authActions.verifyTotpAction({
        code: correctCode(twoFactorSecret),
      });
      expect(refused?.serverError).toBe(TWO_FACTOR_LOCKED_MESSAGE);
    }
    expect(
      await db.twoFactorAttempt.count({ where: { userId: user.id } }),
    ).toBe(TWO_FACTOR_ATTEMPT_LIMIT);

    await db.twoFactorAttempt.updateMany({
      where: { userId: user.id },
      data: {
        attemptedAt: new Date(Date.now() - TWO_FACTOR_ATTEMPT_WINDOW_MS - 1000),
      },
    });

    await expect(
      authActions.verifyTotpAction({ code: correctCode(twoFactorSecret) }),
    ).rejects.toThrow(new RedirectSignal("/dashboard"));
    expect(await isVerified(sessionToken)).toBe(true);
  });

  it("removes a refused try without throwing when a correct code already cleared the rows", async () => {
    const { user } = await seedTwoFactorUser();
    const { createTwoFactorAttempt, deleteTwoFactorAttempt } = await import(
      "@/features/auth/db"
    );
    const { deleteTwoFactorAttemptsByUserId } = await import(
      "@/features/auth/db"
    );

    const attempt = await createTwoFactorAttempt(user.id);
    await deleteTwoFactorAttemptsByUserId(user.id);

    await expect(deleteTwoFactorAttempt(attempt.id)).resolves.toBeUndefined();
  });

  it("checks no more than the limit of codes when guesses run in parallel", async () => {
    const { user, twoFactorSecret } = await seedTwoFactorUser();
    await login(user.email);

    const burst = await Promise.all(
      Array.from({ length: 9 }, () =>
        authActions.verifyTotpAction({ code: wrongCode(twoFactorSecret) }),
      ),
    );
    const burstErrors = burst.map((result) => result?.serverError);
    expect(
      burstErrors.every(
        (error) =>
          error === TWO_FACTOR_WRONG_CODE_MESSAGE ||
          error === TWO_FACTOR_LOCKED_MESSAGE,
      ),
    ).toBe(true);

    let checked = burstErrors.filter(
      (error) => error === TWO_FACTOR_WRONG_CODE_MESSAGE,
    ).length;
    expect(checked).toBeLessThanOrEqual(TWO_FACTOR_ATTEMPT_LIMIT);

    for (let i = 0; i < TWO_FACTOR_ATTEMPT_LIMIT + 1; i++) {
      switchToNewIp();
      const result = await authActions.verifyTotpAction({
        code: wrongCode(twoFactorSecret),
      });
      if (result?.serverError === TWO_FACTOR_WRONG_CODE_MESSAGE) checked += 1;
    }
    expect(checked).toBe(TWO_FACTOR_ATTEMPT_LIMIT);

    switchToNewIp();
    const locked = await authActions.verifyTotpAction({
      code: correctCode(twoFactorSecret),
    });
    expect(locked?.serverError).toBe(TWO_FACTOR_LOCKED_MESSAGE);
  });
});
