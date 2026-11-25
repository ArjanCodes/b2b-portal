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
import { FakeServices } from "../../../tests/fakes/fake-services";

const execFileAsync = promisify(execFile);

let replSet: MongoMemoryReplSet;
let fake: FakeServices;
let db: PrismaClient;
let eventsCore: typeof import("@/features/events/core");
let logger: typeof import("@/lib/helpers/logger").logger;

beforeAll(async () => {
  fake = await new FakeServices().start();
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
  ({ logger } = await import("@/lib/helpers/logger"));
}, 120_000);

afterAll(async () => {
  try {
    await db?.$disconnect();
  } finally {
    await Promise.all([replSet?.stop(), fake?.stop()]);
  }
});

beforeEach(async () => {
  fake.reset();
  vi.stubEnv("STRIPE_ACCOUNT_ID", "acct_test");
  vi.stubEnv("TEAMS_WEBHOOK_URL", fake.teamsUrl);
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
  it("stores one row and posts an Adaptive Card to Teams using describe", async () => {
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
    expect(fake.teams.cards()).toHaveLength(1);
    expect(fake.teams.lastCard()).toMatchObject({
      version: "1.4",
      title: "New order placed for Acme Corp \\(Approval Needed\\)",
      text: "Organization Acme Corp has placed an order for 5 seats of Pro Course \\(total: €1,125.00\\).",
      facts: [
        { title: "Organization", value: "Acme Corp" },
        { title: "Product", value: "Pro Course" },
        { title: "Seats", value: "5" },
        { title: "Total", value: "€1,125.00" },
      ],
      action: {
        title: "Finalize invoice",
        url: "https://dashboard.stripe.com/acct_test/invoices/in_123",
      },
      actionUrl: "https://dashboard.stripe.com/acct_test/invoices/in_123",
    });
  });

  it("posts a quote_requested Adaptive Card with View quote button", async () => {
    const organizationId = objectId();

    const result = await eventsCore.recordEvent({
      organizationId,
      payload: {
        type: "quote_requested",
        organizationName: "Acme Corp",
        courseName: "Pro Course",
        quantity: 10,
        quoteId: "qt_456",
      },
    });

    expect(result.status).toBe("recorded");
    expect(fake.teams.cards()).toHaveLength(1);
    expect(fake.teams.lastCard()).toMatchObject({
      version: "1.4",
      title: "Quote requested by Acme Corp",
      text: "Organization Acme Corp has requested a quote for 10 seats of Pro Course.",
      facts: [
        { title: "Organization", value: "Acme Corp" },
        { title: "Course", value: "Pro Course" },
        { title: "Seats", value: "10" },
      ],
      action: {
        title: "View quote",
        url: "https://dashboard.stripe.com/acct_test/quotes/qt_456",
      },
      actionUrl: "https://dashboard.stripe.com/acct_test/quotes/qt_456",
    });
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

  it("logs a throwing describe without failing the caller after the insert", async () => {
    const errorSpy = spyLoggerError();
    const teamsSink = vi.fn().mockResolvedValue(undefined);
    const { config } = await import("@/config");
    vi.spyOn(
      config.featureFlags,
      "automaticallyFinalizeInvoice",
      "get",
    ).mockImplementation(() => {
      throw new Error("describe exploded");
    });
    const organizationId = objectId();

    const result = await eventsCore.recordEvent(
      {
        organizationId,
        payload: {
          type: "order_placed",
          organizationName: "Acme",
          invoiceId: "in_1",
          productName: "Pro Course",
          quantity: 1,
          invoiceTotal: 1000,
          currency: "eur",
          invoiceFinalizationPolicy: "AUTOMATIC",
        },
      },
      { sinks: { teams: teamsSink } },
    );

    expect(result.status).toBe("recorded");
    expect(await db.event.count({ where: { organizationId } })).toBe(1);
    expect(teamsSink).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining("describe exploded"),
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
