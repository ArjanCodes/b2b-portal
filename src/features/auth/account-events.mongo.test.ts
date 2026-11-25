import { randomUUID } from "node:crypto";
import { sha256 } from "@oslojs/crypto/sha2";
import { encodeHexLowerCase } from "@oslojs/encoding";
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
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("@/lib/integrations/scaleway", () => ({ sendMail: vi.fn() }));

vi.mock("@/features/billing/stripe", () => ({
  createCustomer: vi.fn(async () => ({ id: `cus_${randomUUID()}` })),
  deleteCustomer: vi.fn(),
  updateTaxIdForCustomer: vi.fn(),
}));

let replSet: MongoMemoryReplSet;
let db: PrismaClient;
let authActions: typeof import("@/features/auth/actions");

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, dbName: "account_events_test" },
  });
  process.env.DATABASE_URL = replSet.getUri("account_events_test");
  db = (await import("@/lib/db")).default;
  authActions = await import("@/features/auth/actions");
}, 120_000);

afterAll(async () => {
  try {
    await db?.$disconnect();
  } finally {
    await replSet?.stop();
  }
});

beforeEach(async () => {
  cookieJar.clear();
  await db.event.deleteMany();
});

describe("account events", () => {
  it("records account_created when someone signs up", async () => {
    const result = await authActions.signupAction({
      email: "nina@acme.test",
      name: "Nina",
      organizationName: "Acme Corp",
      password: "Strong-Password-123!",
      billingAddress: {
        line1: "Main Street 1",
        city: "Amsterdam",
        postalCode: "1000 AA",
        country: "NL",
      },
    });

    expect(result?.serverError).toBeUndefined();
    const organization = await db.organization.findFirstOrThrow({
      where: { name: "Acme Corp" },
    });
    const events = await db.event.findMany();
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      type: "account_created",
      organizationId: organization.id,
      payload: { type: "account_created", organizationName: "Acme Corp" },
    });
  });

  it("records account_activated on the first password set and not on the next", async () => {
    const organization = await db.organization.create({
      data: {
        name: "Acme Corp",
        appId: `app_${randomUUID()}`,
        status: "ACTIVE",
        billingAddress: {
          line1: "Main Street 1",
          city: "Amsterdam",
          postalCode: "1000 AA",
          country: "NL",
        },
      },
    });
    const user = await db.user.create({
      data: {
        email: "nina@acme.test",
        name: "Nina",
        emailVerified: true,
        passwordHash: "unused",
        organizationId: organization.id,
      },
    });
    const setPassword = async () => {
      const token = randomUUID();
      await db.passwordResetToken.create({
        data: {
          tokenHash: encodeHexLowerCase(
            sha256(new TextEncoder().encode(token)),
          ),
          userId: user.id,
          expiresAt: new Date(Date.now() + 60_000),
        },
      });
      return authActions.changePasswordAction({
        password: "New-Password-456!",
        confirmPassword: "New-Password-456!",
        token,
      });
    };

    const first = await setPassword();
    expect(first?.serverError).toBeUndefined();
    expect(await db.event.findMany()).toEqual([
      expect.objectContaining({
        type: "account_activated",
        organizationId: organization.id,
        payload: {
          type: "account_activated",
          organizationName: "Acme Corp",
          userEmail: "nina@acme.test",
        },
      }),
    ]);

    await db.user.update({
      where: { id: user.id },
      data: { lastActive: new Date() },
    });
    await setPassword();
    expect(await db.event.count()).toBe(1);
  });
});
