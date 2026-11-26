import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { promisify } from "node:util";
import type { PrismaClient } from "@prisma/client";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const execFileAsync = promisify(execFile);

let replSet: MongoMemoryReplSet;
let db: PrismaClient;
let eventsCore: typeof import("@/features/events/core");
let teams: typeof import("@/lib/integrations/teams");
let logger: typeof import("@/lib/helpers/logger").logger;

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, dbName: "events_core_test" },
  });
  const uri = replSet.getUri("events_core_test");
  process.env.DATABASE_URL = uri;
  await execFileAsync(
    "pnpm",
    ["exec", "prisma", "db", "push", "--skip-generate"],
    {
      env: { ...process.env, DATABASE_URL: uri },
      timeout: 30_000,
    },
  );
  delete (globalThis as { prisma?: unknown }).prisma;
  vi.resetModules();
  db = (await import("@/lib/db")).default;
  eventsCore = await import("@/features/events/core");
  teams = await import("@/lib/integrations/teams");
  ({ logger } = await import("@/lib/helpers/logger"));
}, 120_000);

afterAll(async () => {
  try {
    await db?.$disconnect();
  } finally {
    await replSet?.stop();
  }
});

beforeEach(async () => {
  vi.stubEnv("STRIPE_ACCOUNT_ID", "acct_test");
  await db.event.deleteMany();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

const objectId = () => randomBytes(12).toString("hex");

describe("Event collection indexes", () => {
  it("has a unique index on dedupeKey and a descending index on createdAt", async () => {
    const response = (await db.$runCommandRaw({
      listIndexes: "events",
    })) as {
      cursor?: {
        firstBatch?: Array<{
          key?: Record<string, number>;
          unique?: boolean;
          sparse?: boolean;
        }>;
      };
    };

    const indexes = response.cursor?.firstBatch ?? [];
    expect(indexes).toContainEqual(
      expect.objectContaining({
        key: { organizationId: 1, dedupeKey: 1 },
        unique: true,
      }),
    );
    expect(indexes).toContainEqual(
      expect.objectContaining({
        key: { createdAt: -1 },
      }),
    );
  });
});

const spyLoggerError = () =>
  vi
    .spyOn(logger, "error")
    .mockImplementation(
      () => undefined as unknown as ReturnType<typeof logger.error>,
    );

describe("recordEvent against MongoDB", () => {
  it("stores one row and delivers through the default Teams sink using describe", async () => {
    const sendSpy = vi
      .spyOn(teams, "sendTeamsMessage")
      .mockResolvedValue(undefined);
    const organizationId = objectId();

    const result = await eventsCore.recordEvent({
      organizationId,
      payload: {
        type: "order_placed",
        organizationName: "Acme Corp",
        invoiceId: "in_123",
        productName: "Pro Course",
        quantity: 5,
        invoiceTotal: 112_500,
        currency: "eur",
        invoiceFinalizationPolicy: "MANUAL",
      },
    });

    expect(result.status).toBe("recorded");
    const rows = await db.event.findMany({ where: { organizationId } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      type: "order_placed",
      organizationId,
      actorUserId: null,
      dedupeKey: expect.any(String),
      payload: {
        type: "order_placed",
        organizationName: "Acme Corp",
        invoiceId: "in_123",
        productName: "Pro Course",
        quantity: 5,
        invoiceTotal: 112_500,
        currency: "eur",
        invoiceFinalizationPolicy: "MANUAL",
      },
    });
    expect(sendSpy).toHaveBeenCalledTimes(1);
    expect(sendSpy).toHaveBeenCalledWith(
      "New order placed for Acme Corp (Approval Needed)",
      'Organization Acme Corp has placed an order for 5 seats of Pro Course (total: €1,125.00). <a href="https://dashboard.stripe.com/acct_test/invoices/in_123">Finalize invoice</a>',
    );
  });

  it("allows multiple events without a dedupeKey", async () => {
    const teamsSink = vi.fn().mockResolvedValue(undefined);
    const organizationId = objectId();

    const first = await eventsCore.recordEvent(
      {
        organizationId,
        payload: { type: "account_created", organizationName: "Acme" },
      },
      { sinks: { teams: teamsSink } },
    );
    const second = await eventsCore.recordEvent(
      {
        organizationId,
        payload: {
          type: "account_activated",
          organizationName: "Acme",
          userEmail: "nina@acme.test",
        },
      },
      { sinks: { teams: teamsSink } },
    );

    expect(first.status).toBe("recorded");
    expect(second.status).toBe("recorded");
    expect(await db.event.count({ where: { organizationId } })).toBe(2);
    expect(teamsSink).toHaveBeenCalledTimes(2);
  });

  it("deduplicates on dedupeKey so two inserts produce one row and one sink run", async () => {
    const teamsSink = vi.fn().mockResolvedValue(undefined);
    const organizationId = objectId();
    const input = {
      organizationId,
      dedupeKey: "order:in_dup_1",
      payload: {
        type: "quote_requested" as const,
        organizationName: "Acme",
        courseName: "Pro Course",
        quantity: 4,
        quoteId: "qt_1",
      },
    };

    const first = await eventsCore.recordEvent(input, {
      sinks: { teams: teamsSink },
    });
    const second = await eventsCore.recordEvent(input, {
      sinks: { teams: teamsSink },
    });

    expect(first.status).toBe("recorded");
    expect(second).toEqual({ status: "duplicate" });
    expect(await db.event.count({ where: { organizationId } })).toBe(1);
    expect(teamsSink).toHaveBeenCalledTimes(1);
  });

  it("logs a failing sink, does not fail the caller, and still runs the next sink", async () => {
    const errorSpy = spyLoggerError();
    const failingTeamsSink = vi
      .fn()
      .mockRejectedValue(new Error("teams webhook 500"));
    const nextSink = vi.fn().mockResolvedValue(undefined);
    const organizationId = objectId();

    const result = await eventsCore.recordEvent(
      {
        organizationId,
        payload: { type: "account_created", organizationName: "Acme" },
      },
      {
        sinks: {
          teams: failingTeamsSink,
          feed: nextSink,
        },
      },
    );

    expect(result.status).toBe("recorded");
    expect(await db.event.count({ where: { organizationId } })).toBe(1);
    expect(failingTeamsSink).toHaveBeenCalledTimes(1);
    expect(nextSink).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining("teams webhook 500"),
    );
  });

  it("returns the result and runs the next sink when a sink throws synchronously", async () => {
    const errorSpy = spyLoggerError();
    const throwingSink = vi.fn(() => {
      throw new Error("sync sink boom");
    });
    const nextSink = vi.fn().mockResolvedValue(undefined);
    const organizationId = objectId();

    const result = await eventsCore.recordEvent(
      {
        organizationId,
        payload: { type: "account_created", organizationName: "Acme" },
      },
      { sinks: { teams: throwingSink, feed: nextSink } },
    );

    expect(result.status).toBe("recorded");
    expect(await db.event.count({ where: { organizationId } })).toBe(1);
    expect(nextSink).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining("sync sink boom"),
    );
  });

  it("logs a failed insert without throwing and skips sinks", async () => {
    const errorSpy = spyLoggerError();
    const teamsSink = vi.fn().mockResolvedValue(undefined);

    const result = await eventsCore.recordEvent(
      {
        organizationId: "not-a-valid-object-id",
        payload: { type: "account_created", organizationName: "Acme" },
      },
      { sinks: { teams: teamsSink } },
    );

    expect(result).toEqual({ status: "failed" });
    expect(await db.event.count()).toBe(0);
    expect(teamsSink).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining("Failed to record event account_created"),
    );
  });

  it("logs a malformed runtime payload without throwing, inserting, or running sinks", async () => {
    const errorSpy = spyLoggerError();
    const teamsSink = vi.fn().mockResolvedValue(undefined);

    const result = await eventsCore.recordEvent(
      {
        organizationId: objectId(),
        payload: {
          type: "quote_requested",
          organizationName: "Acme",
          courseName: "Pro Course",
          quantity: -3,
          quoteId: "qt_bad",
        },
      },
      { sinks: { teams: teamsSink } },
    );

    expect(result).toEqual({ status: "invalid" });
    expect(await db.event.count()).toBe(0);
    expect(teamsSink).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining("Invalid event payload"),
    );
  });
});
