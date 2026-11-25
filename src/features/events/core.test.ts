import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildActivityFeed,
  describe as describeEvent,
  EVENT_ROUTES,
} from "@/features/events/core";
import {
  type EventPayload,
  eventPayloadSchema,
  type RecordEventInput,
  recordEventInputSchema,
} from "@/features/events/schema";

const flags = vi.hoisted(() => ({ automaticallyFinalizeInvoice: true }));

vi.mock("@/config", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/config")>();
  return {
    ...actual,
    config: { ...actual.config, featureFlags: flags },
  };
});

beforeEach(() => {
  flags.automaticallyFinalizeInvoice = true;
  vi.stubEnv("STRIPE_ACCOUNT_ID", "acct_test");
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("describe", () => {
  it("describes an account_created event", () => {
    expect(
      describeEvent({
        organizationId: "org_123",
        payload: {
          type: "account_created",
          organizationName: "Acme Corp",
        },
      }),
    ).toEqual({
      title: "New account created",
      text: "Organization Acme Corp has created an account and is pending approval.",
      facts: [{ label: "Organization", value: "Acme Corp" }],
      href: "/admin/organizations/org_123",
    });
  });

  it("describes an account_activated event", () => {
    expect(
      describeEvent({
        organizationId: "org_123",
        payload: {
          type: "account_activated",
          organizationName: "Acme Corp",
          userEmail: "nina@acme.test",
        },
      }),
    ).toEqual({
      title: "Account activated",
      text: "User nina@acme.test has activated their account.",
      facts: [
        { label: "Organization", value: "Acme Corp" },
        { label: "User", value: "nina@acme.test" },
      ],
      href: "/admin/organizations/org_123",
    });
  });

  it("describes a manual-finalization order_placed event with Finalize invoice action", () => {
    expect(
      describeEvent({
        organizationId: "org_123",
        payload: {
          type: "order_placed",
          organizationName: "Acme Corp",
          invoiceId: "in_456",
          productName: "Pro Course",
          quantity: 5,
          invoiceTotal: 112_500,
          currency: "eur",
          invoiceFinalizationPolicy: "MANUAL",
        },
      }),
    ).toEqual({
      title: "New order placed for Acme Corp (Approval Needed)",
      text: "Organization Acme Corp has placed an order for 5 seats of Pro Course (total: €1,125.00).",
      facts: [
        { label: "Organization", value: "Acme Corp" },
        { label: "Product", value: "Pro Course" },
        { label: "Seats", value: "5" },
        { label: "Total", value: "€1,125.00" },
      ],
      href: "https://dashboard.stripe.com/acct_test/invoices/in_456",
      actionLabel: "Finalize invoice",
    });
  });

  it("describes an automatic-finalization USD order_placed event with View invoice action", () => {
    flags.automaticallyFinalizeInvoice = true;
    expect(
      describeEvent({
        organizationId: "org_123",
        payload: {
          type: "order_placed",
          organizationName: "Globex",
          invoiceId: "in_789",
          productName: "Team Course",
          quantity: 1,
          invoiceTotal: 30_000,
          currency: "usd",
          invoiceFinalizationPolicy: "AUTOMATIC",
        },
      }),
    ).toEqual({
      title: "New order placed for Globex",
      text: "Organization Globex has placed an order for 1 seat of Team Course (total: $300.00).",
      facts: [
        { label: "Organization", value: "Globex" },
        { label: "Product", value: "Team Course" },
        { label: "Seats", value: "1" },
        { label: "Total", value: "$300.00" },
      ],
      href: "https://dashboard.stripe.com/acct_test/invoices/in_789",
      actionLabel: "View invoice",
    });
  });

  it("asks for approval on an AUTOMATIC order while the finalization flag is off", () => {
    flags.automaticallyFinalizeInvoice = false;
    const described = describeEvent({
      organizationId: "org_123",
      payload: {
        type: "order_placed",
        organizationName: "Globex",
        invoiceId: "in_789",
        productName: "Team Course",
        quantity: 1,
        invoiceTotal: 30_000,
        currency: "usd",
        invoiceFinalizationPolicy: "AUTOMATIC",
      },
    });

    expect(described.title).toBe(
      "New order placed for Globex (Approval Needed)",
    );
    expect(described.actionLabel).toBe("Finalize invoice");
  });

  it("describes a quote_requested event", () => {
    expect(
      describeEvent({
        organizationId: "org_123",
        payload: {
          type: "quote_requested",
          organizationName: "Acme Corp",
          courseName: "Pro Course",
          quantity: 10,
          quoteId: "qt_456",
        },
      }),
    ).toEqual({
      title: "Quote requested by Acme Corp",
      text: "Organization Acme Corp has requested a quote for 10 seats of Pro Course.",
      facts: [
        { label: "Organization", value: "Acme Corp" },
        { label: "Course", value: "Pro Course" },
        { label: "Seats", value: "10" },
      ],
      href: "https://dashboard.stripe.com/acct_test/quotes/qt_456",
      actionLabel: "Review draft quote",
    });
  });

  it("uses singular seat wording for a 1-seat quote request", () => {
    const described = describeEvent({
      organizationId: "org_123",
      payload: {
        type: "quote_requested",
        organizationName: "Acme Corp",
        courseName: "Pro Course",
        quantity: 1,
        quoteId: "qt_1",
      },
    });

    expect(described.text).toBe(
      "Organization Acme Corp has requested a quote for 1 seat of Pro Course.",
    );
  });

  it("describes an organization_approved event", () => {
    expect(
      describeEvent({
        organizationId: "org_123",
        payload: {
          type: "organization_approved",
          organizationName: "Acme Corp",
        },
      }),
    ).toEqual({
      title: "Organization approved",
      text: "Organization Acme Corp was approved and can now sign in.",
      facts: [{ label: "Organization", value: "Acme Corp" }],
      href: "/admin/organizations/org_123",
    });
  });

  it("describes a quote_accepted event", () => {
    expect(
      describeEvent({
        organizationId: "org_123",
        payload: {
          type: "quote_accepted",
          organizationName: "Acme Corp",
          quoteId: "qt_456",
          quoteNumber: "QT-0042",
          amountTotal: 112_500,
          currency: "eur",
        },
      }),
    ).toEqual({
      title: "Quote accepted",
      text: "Quote QT-0042 for Acme Corp was accepted (total: €1,125.00).",
      facts: [
        { label: "Organization", value: "Acme Corp" },
        { label: "Quote", value: "QT-0042" },
        { label: "Total", value: "€1,125.00" },
      ],
      href: "https://dashboard.stripe.com/acct_test/quotes/qt_456",
    });
  });

  it("falls back to the quote id when the accepted quote has no number", () => {
    const described = describeEvent({
      organizationId: "org_123",
      payload: {
        type: "quote_accepted",
        organizationName: "Acme Corp",
        quoteId: "qt_456",
        quoteNumber: null,
        amountTotal: 5_000,
        currency: "usd",
      },
    });

    expect(described.text).toBe(
      "Quote qt_456 for Acme Corp was accepted (total: $50.00).",
    );
  });

  it("describes an invoice_finalized event", () => {
    expect(
      describeEvent({
        organizationId: "org_123",
        payload: {
          type: "invoice_finalized",
          organizationName: "Acme Corp",
          invoiceId: "in_789",
          invoiceNumber: "INV-0007",
          invoiceTotal: 25_000,
          currency: "usd",
        },
      }),
    ).toEqual({
      title: "Invoice finalized",
      text: "Invoice INV-0007 for Acme Corp was finalized (total: $250.00).",
      facts: [
        { label: "Organization", value: "Acme Corp" },
        { label: "Invoice", value: "INV-0007" },
        { label: "Total", value: "$250.00" },
      ],
      href: "/admin/organizations/org_123",
    });
  });

  it("falls back to the invoice id when the finalized invoice has no number", () => {
    const described = describeEvent({
      organizationId: "org_123",
      payload: {
        type: "invoice_finalized",
        organizationName: "Acme Corp",
        invoiceId: "in_789",
        invoiceNumber: null,
        invoiceTotal: 0,
        currency: "eur",
      },
    });

    expect(described.text).toBe(
      "Invoice in_789 for Acme Corp was finalized (total: €0.00).",
    );
  });
});

describe("buildActivityFeed", () => {
  const now = new Date("2026-11-25T12:00:00Z");
  const hoursAgo = (hours: number) =>
    new Date(now.getTime() - hours * 60 * 60 * 1000);

  it("lists events newest first with organization link, age and actor name", () => {
    const feed = buildActivityFeed({
      events: [
        {
          id: "evt_old",
          organizationId: "org_1",
          actorUserId: null,
          payload: { type: "account_created", organizationName: "Acme" },
          createdAt: hoursAgo(50),
        },
        {
          id: "evt_new",
          organizationId: "org_2",
          actorUserId: "user_admin",
          payload: { type: "organization_approved", organizationName: "Beta" },
          createdAt: hoursAgo(2),
        },
      ],
      actorNames: new Map([["user_admin", "Sam Admin"]]),
      now,
    });

    expect(feed).toEqual({
      rows: [
        {
          id: "evt_new",
          title: "Organization approved",
          text: "Organization Beta was approved and can now sign in.",
          organization: { name: "Beta", href: "/admin/organizations/org_2" },
          actorName: "Sam Admin",
          age: "2 hours ago",
        },
        {
          id: "evt_old",
          title: "New account created",
          text: "Organization Acme has created an account and is pending approval.",
          organization: { name: "Acme", href: "/admin/organizations/org_1" },
          actorName: null,
          age: "2 days ago",
        },
      ],
      invalidEventIds: [],
    });
  });

  it("names a removed actor and skips rows whose payload no longer parses", () => {
    const feed = buildActivityFeed({
      events: [
        {
          id: "evt_orphan_actor",
          organizationId: "org_1",
          actorUserId: "user_gone",
          payload: { type: "organization_approved", organizationName: "Acme" },
          createdAt: hoursAgo(1),
        },
        {
          id: "evt_broken",
          organizationId: "org_1",
          actorUserId: null,
          payload: { type: "organization_approved" },
          createdAt: hoursAgo(1),
        },
      ],
      actorNames: new Map(),
      now,
    });

    expect(feed.rows.map((row) => [row.id, row.actorName])).toEqual([
      ["evt_orphan_actor", "Deleted user"],
    ]);
    expect(feed.invalidEventIds).toEqual(["evt_broken"]);
  });
});

describe("EVENT_ROUTES", () => {
  it("routes customer events to teams and feed, admin outcomes to the feed only", () => {
    expect(EVENT_ROUTES).toEqual({
      account_created: ["teams", "feed"],
      account_activated: ["teams", "feed"],
      order_placed: ["teams", "feed"],
      quote_requested: ["teams", "feed"],
      organization_approved: ["feed"],
      quote_accepted: ["feed"],
      invoice_finalized: ["feed"],
    });
  });

  it("covers every variant in eventPayloadSchema", () => {
    const schemaTypes = eventPayloadSchema.options
      .map((option) => option.shape.type.value)
      .sort();

    expect(Object.keys(EVENT_ROUTES).sort()).toEqual(schemaTypes);
  });
});

describe("eventPayloadSchema and recordEventInputSchema", () => {
  it("normalizes userEmail on account_activated and currency on order_placed", () => {
    const activated = eventPayloadSchema.parse({
      type: "account_activated",
      organizationName: "Acme",
      userEmail: "  Nina@Acme.TEST  ",
    });
    expect(activated).toEqual({
      type: "account_activated",
      organizationName: "Acme",
      userEmail: "nina@acme.test",
    });

    const order = eventPayloadSchema.parse({
      type: "order_placed",
      organizationName: "Acme",
      invoiceId: "in_1",
      productName: "Pro Course",
      quantity: 3,
      invoiceTotal: 75_000,
      currency: " EUR ",
      invoiceFinalizationPolicy: "AUTOMATIC",
    });
    expect(order).toMatchObject({ currency: "eur" });
  });

  it.each([
    ["unknown type", { type: "unknown_event", organizationName: "Acme" }],
    ["missing organizationName", { type: "account_created" }],
    [
      "invalid email on account_activated",
      {
        type: "account_activated",
        organizationName: "Acme",
        userEmail: "not-an-email",
      },
    ],
    [
      "non-positive quantity on order_placed",
      {
        type: "order_placed",
        organizationName: "Acme",
        invoiceId: "in_1",
        productName: "Pro Course",
        quantity: 0,
        invoiceTotal: 0,
        currency: "eur",
        invoiceFinalizationPolicy: "MANUAL",
      },
    ],
    [
      "negative total on order_placed",
      {
        type: "order_placed",
        organizationName: "Acme",
        invoiceId: "in_1",
        productName: "Pro Course",
        quantity: 2,
        invoiceTotal: -1,
        currency: "eur",
        invoiceFinalizationPolicy: "MANUAL",
      },
    ],
    [
      "invalid currency on order_placed",
      {
        type: "order_placed",
        organizationName: "Acme",
        invoiceId: "in_1",
        productName: "Pro Course",
        quantity: 2,
        invoiceTotal: 1000,
        currency: "euros",
        invoiceFinalizationPolicy: "MANUAL",
      },
    ],
    [
      "invalid policy on order_placed",
      {
        type: "order_placed",
        organizationName: "Acme",
        invoiceId: "in_1",
        productName: "Pro Course",
        quantity: 2,
        invoiceTotal: 1000,
        currency: "eur",
        invoiceFinalizationPolicy: "LATER",
      },
    ],
    [
      "missing quoteId on quote_requested",
      {
        type: "quote_requested",
        organizationName: "Acme",
        courseName: "Pro Course",
        quantity: 5,
      },
    ],
  ])("rejects %s", (_, payload) => {
    expect(eventPayloadSchema.safeParse(payload).success).toBe(false);
  });

  it("rejects empty organizationId or empty dedupeKey", () => {
    expect(
      recordEventInputSchema.safeParse({
        organizationId: "",
        payload: { type: "account_created", organizationName: "Acme" },
      }).success,
    ).toBe(false);

    expect(
      recordEventInputSchema.safeParse({
        organizationId: "org_1",
        dedupeKey: "",
        payload: { type: "account_created", organizationName: "Acme" },
      }).success,
    ).toBe(false);
  });

  it("rejects malformed payloads at compile time", () => {
    const valid: RecordEventInput = {
      organizationId: "org_1",
      payload: { type: "account_created", organizationName: "Acme" },
    };
    expect(valid.payload.type).toBe("account_created");

    const checkMalformedTypes = () => {
      // @ts-expect-error account_activated requires userEmail
      const missingEmail: EventPayload = {
        type: "account_activated",
        organizationName: "Acme",
      };
      // @ts-expect-error order_placed requires invoice fields
      const missingInvoice: EventPayload = {
        type: "order_placed",
        organizationName: "Acme",
      };
      const unknownType: EventPayload = {
        // @ts-expect-error unknown event type is rejected by the union
        type: "not_a_real_event",
        organizationName: "Acme",
      };
      return [missingEmail, missingInvoice, unknownType];
    };

    expect(typeof checkMalformedTypes).toBe("function");
  });
});
