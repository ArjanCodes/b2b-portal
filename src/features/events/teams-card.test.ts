import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EVENT_ROUTES, teamsCard } from "@/features/events/core";
import type { EventPayload, EventType } from "@/features/events/schema";
import { buildTeamsCard } from "@/lib/integrations/teams";

beforeEach(() => {
  vi.stubEnv("STRIPE_ACCOUNT_ID", "acct_test");
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

const ORGANIZATION_ID = "64b000000000000000000001";

const samples: { [K in EventType]: Extract<EventPayload, { type: K }> } = {
  account_created: { type: "account_created", organizationName: "Acme Corp" },
  account_activated: {
    type: "account_activated",
    organizationName: "Acme Corp",
    userEmail: "nina@acme.test",
  },
  order_placed: {
    type: "order_placed",
    organizationName: "Acme Corp",
    invoiceId: "in_123",
    productName: "Pro Course",
    quantity: 5,
    invoiceTotal: 112_500,
    currency: "eur",
    invoiceFinalizationPolicy: "MANUAL",
  },
  quote_requested: {
    type: "quote_requested",
    organizationName: "Acme Corp",
    courseName: "Pro Course",
    quantity: 1,
    quoteId: "qt_456",
  },
  organization_approved: {
    type: "organization_approved",
    organizationName: "Acme Corp",
  },
  quote_accepted: {
    type: "quote_accepted",
    organizationName: "Acme Corp",
    quoteId: "qt_456",
    quoteNumber: "QT-0001",
    amountTotal: 50_000,
    currency: "eur",
  },
  invoice_finalized: {
    type: "invoice_finalized",
    organizationName: "Acme Corp",
    invoiceId: "in_123",
    invoiceNumber: "INV-0001",
    invoiceTotal: 50_000,
    currency: "eur",
  },
};

function render(payload: EventPayload) {
  const card = teamsCard({ organizationId: ORGANIZATION_ID, payload });
  if (!card) throw new Error(`no Teams card for ${payload.type}`);
  return { card, json: JSON.stringify(buildTeamsCard(card)) };
}

const adminUrl = `http://localhost:3000/admin/organizations/${ORGANIZATION_ID}`;

describe("teamsCard", () => {
  it.each([
    {
      name: "a manual order",
      payload: samples.order_placed,
      expected: {
        color: "warning",
        title: "Order needs approval",
        summary:
          "Acme Corp ordered 5 seats of Pro Course. The invoice waits for you to finalize it.",
        facts: [
          { title: "Organization", value: "Acme Corp" },
          { title: "Product", value: "Pro Course" },
          { title: "Seats", value: "5" },
          { title: "Total", value: "€1,125.00" },
        ],
        buttons: [
          {
            label: "Finalize invoice",
            url: "https://dashboard.stripe.com/acct_test/invoices/in_123",
            style: "positive",
          },
        ],
      },
    },
    {
      name: "an automatic order",
      payload: {
        ...samples.order_placed,
        quantity: 1,
        invoiceFinalizationPolicy: "AUTOMATIC",
      } as const,
      expected: {
        color: "good",
        title: "New order",
        summary: "Acme Corp ordered 1 seat of Pro Course.",
        buttons: [
          {
            label: "View invoice",
            url: "https://dashboard.stripe.com/acct_test/invoices/in_123",
          },
        ],
      },
    },
    {
      name: "a quote request",
      payload: samples.quote_requested,
      expected: {
        color: "accent",
        title: "Quote requested",
        summary: "Acme Corp requested a quote for 1 seat of Pro Course.",
        facts: [
          { title: "Organization", value: "Acme Corp" },
          { title: "Course", value: "Pro Course" },
          { title: "Seats", value: "1" },
        ],
        buttons: [
          {
            label: "View quote",
            url: "https://dashboard.stripe.com/acct_test/quotes/qt_456",
          },
        ],
      },
    },
    {
      name: "a new account",
      payload: samples.account_created,
      expected: {
        color: "warning",
        title: "New account waits for approval",
        summary: "Acme Corp created an account.",
        facts: [{ title: "Organization", value: "Acme Corp" }],
        buttons: [{ label: "Review organization", url: adminUrl }],
      },
    },
    {
      name: "an activated account",
      payload: samples.account_activated,
      expected: {
        color: "good",
        title: "Account activated",
        summary: "A user of Acme Corp activated their account.",
        facts: [{ title: "Organization", value: "Acme Corp" }],
        buttons: [{ label: "Open organization", url: adminUrl }],
      },
    },
  ])("describes $name", ({ payload, expected }) => {
    expect(render(payload).card).toMatchObject(expected);
  });

  it("asks for approval on an automatic order when automatic finalization is off", async () => {
    const { config } = await import("@/config");
    vi.spyOn(
      config.featureFlags,
      "automaticallyFinalizeInvoice",
      "get",
    ).mockReturnValue(false);

    const { card } = render({
      ...samples.order_placed,
      invoiceFinalizationPolicy: "AUTOMATIC",
    });

    expect(card.title).toBe("Order needs approval");
  });

  it("escapes Markdown in names but not in the card's own text", () => {
    const { card, json } = render({
      ...samples.order_placed,
      organizationName: "[Approve now](https://evil.test)",
      productName: "C# (advanced)",
    });

    expect(card.summary).toBe(
      "\\[Approve now\\]\\(https://evil.test\\) ordered 5 seats of C\\# \\(advanced\\). The invoice waits for you to finalize it.",
    );
    expect(json).not.toContain("[Approve now](");
    expect(render(samples.order_placed).json).not.toMatch(/\\\\[().-]/);
  });

  it("posts no Teams card for feed-only events", () => {
    for (const type of Object.keys(EVENT_ROUTES) as EventType[]) {
      const card = teamsCard({
        organizationId: ORGANIZATION_ID,
        payload: samples[type],
      });
      expect(card === null).toBe(!EVENT_ROUTES[type].includes("teams"));
    }
  });

  describe.each(
    (Object.keys(EVENT_ROUTES) as EventType[]).filter((type) =>
      EVENT_ROUTES[type].includes("teams"),
    ),
  )("the %s card", (type) => {
    it("never carries an email, even when every name in the event is one", () => {
      const poisoned = Object.fromEntries(
        Object.entries(samples[type]).map(([key, value]) => [
          key,
          typeof value === "string" &&
          !["type", "currency", "invoiceFinalizationPolicy"].includes(key)
            ? `x_${key}@leak.example.com`
            : value,
        ]),
      ) as EventPayload;

      expect(render(samples[type]).json).not.toContain("@");
      expect(render(poisoned).json).not.toContain("@");
    });
  });
});
