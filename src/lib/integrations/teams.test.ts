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
import { describe as describeEvent } from "@/features/events/core";
import { logger } from "@/lib/helpers/logger";
import { buildTeamsCard, sendTeamsCard } from "@/lib/integrations/teams";
import { register } from "../../../instrumentation";
import { FakeServices } from "../../../tests/fakes/fake-services";
import { TEAMS_ROUTES } from "../../../tests/fakes/routes";

let fake: FakeServices;

beforeAll(async () => {
  fake = await new FakeServices().start();
});

afterAll(async () => {
  await fake.stop();
});

beforeEach(() => {
  fake.reset();
  vi.stubEnv("STRIPE_ACCOUNT_ID", "acct_test");
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("buildTeamsCard", () => {
  it("builds an Adaptive Card 1.4 message envelope with title and wrapped text", () => {
    const payload = buildTeamsCard({
      title: "B2B portal: missing environment variables",
      text: "The application failed to start because of invalid environment variables: DATABASE_URL",
    });

    expect(payload).toEqual({
      type: "message",
      attachments: [
        {
          contentType: "application/vnd.microsoft.card.adaptive",
          contentUrl: null,
          content: {
            $schema: "http://adaptivecards.io/schemas/adaptive-card.json",
            type: "AdaptiveCard",
            version: "1.4",
            body: [
              {
                type: "TextBlock",
                text: "B2B portal: missing environment variables",
                weight: "Bolder",
                size: "Medium",
                wrap: true,
              },
              {
                type: "TextBlock",
                text: "The application failed to start because of invalid environment variables: DATABASE_URL",
                wrap: true,
              },
            ],
          },
        },
      ],
    });
    expect(payload.attachments[0].content.actions).toBeUndefined();
  });

  it("omits FactSet when facts is empty", () => {
    const payload = buildTeamsCard({
      title: "Empty facts",
      text: "No facts attached.",
      facts: [],
    });

    expect(payload.attachments[0].content.body).toHaveLength(2);
  });

  it("renders a FactSet and Action.OpenUrl from a described manual order_placed event", () => {
    const described = describeEvent({
      organizationId: "org_1",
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
    });

    const payload = buildTeamsCard({
      title: described.title,
      text: described.text,
      facts: described.facts,
      action: described.actionLabel
        ? { label: described.actionLabel, url: described.href }
        : undefined,
    });

    const card = payload.attachments[0].content;
    expect(card.version).toBe("1.4");
    expect(card.body).toEqual([
      {
        type: "TextBlock",
        text: "New order placed for Acme Corp (Approval Needed)",
        weight: "Bolder",
        size: "Medium",
        wrap: true,
      },
      {
        type: "TextBlock",
        text: "Organization Acme Corp has placed an order for 5 seats of Pro Course (total: €1,125.00).",
        wrap: true,
      },
      {
        type: "FactSet",
        facts: [
          { title: "Organization", value: "Acme Corp" },
          { title: "Product", value: "Pro Course" },
          { title: "Seats", value: "5" },
          { title: "Total", value: "€1,125.00" },
        ],
      },
    ]);
    expect(card.actions).toEqual([
      {
        type: "Action.OpenUrl",
        title: "Finalize invoice",
        url: "https://dashboard.stripe.com/acct_test/invoices/in_456",
      },
    ]);
  });

  it("renders View invoice action for automatic order_placed and Review draft quote for quote_requested", () => {
    const autoOrder = describeEvent({
      organizationId: "org_1",
      payload: {
        type: "order_placed",
        organizationName: "Globex",
        invoiceId: "in_auto",
        productName: "Team Course",
        quantity: 2,
        invoiceTotal: 50_000,
        currency: "usd",
        invoiceFinalizationPolicy: "AUTOMATIC",
      },
    });
    const orderCard = buildTeamsCard({
      title: autoOrder.title,
      text: autoOrder.text,
      facts: autoOrder.facts,
      action: autoOrder.actionLabel
        ? { label: autoOrder.actionLabel, url: autoOrder.href }
        : undefined,
    }).attachments[0].content;

    expect(orderCard.actions).toEqual([
      {
        type: "Action.OpenUrl",
        title: "View invoice",
        url: "https://dashboard.stripe.com/acct_test/invoices/in_auto",
      },
    ]);

    const quote = describeEvent({
      organizationId: "org_1",
      payload: {
        type: "quote_requested",
        organizationName: "Acme Corp",
        courseName: "Pro Course",
        quantity: 10,
        quoteId: "qt_789",
      },
    });
    const quoteCard = buildTeamsCard({
      title: quote.title,
      text: quote.text,
      facts: quote.facts,
      action: quote.actionLabel
        ? { label: quote.actionLabel, url: quote.href }
        : undefined,
    }).attachments[0].content;

    expect(quoteCard.body[2]).toEqual({
      type: "FactSet",
      facts: [
        { title: "Organization", value: "Acme Corp" },
        { title: "Course", value: "Pro Course" },
        { title: "Seats", value: "10" },
      ],
    });
    expect(quoteCard.actions).toEqual([
      {
        type: "Action.OpenUrl",
        title: "Review draft quote",
        url: "https://dashboard.stripe.com/acct_test/quotes/qt_789",
      },
    ]);
  });
});

describe("sendTeamsCard", () => {
  it("sends nothing and logs no error when TEAMS_WEBHOOK_URL is unset, regardless of APP_ENV", async () => {
    vi.stubEnv("APP_ENV", "production");
    vi.stubEnv("TEAMS_WEBHOOK_URL", "");
    const errorSpy = vi
      .spyOn(logger, "error")
      .mockImplementation(
        () => undefined as unknown as ReturnType<typeof logger.error>,
      );

    await sendTeamsCard({
      title: "Should not send",
      text: "Webhook URL is unset.",
    });

    expect(fake.teams.cards()).toEqual([]);
    expect(fake.requestCount(TEAMS_ROUTES.webhook)).toBe(0);
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it("posts the card when TEAMS_WEBHOOK_URL is set, even in development", async () => {
    vi.stubEnv("APP_ENV", "development");
    vi.stubEnv("TEAMS_WEBHOOK_URL", fake.teamsUrl);

    await sendTeamsCard({
      title: "New account created",
      text: "Organization Acme Corp has created an account and is pending approval.",
      facts: [{ label: "Organization", value: "Acme Corp" }],
    });

    expect(fake.teams.cardCount).toBe(1);
    expect(fake.teams.lastCard()).toMatchObject({
      version: "1.4",
      title: "New account created",
      text: "Organization Acme Corp has created an account and is pending approval.",
      facts: [{ title: "Organization", value: "Acme Corp" }],
      action: null,
      actionUrl: null,
    });
  });

  it("logs the HTTP status and swallows non-2xx responses without leaking the webhook URL", async () => {
    const webhookUrl = `${fake.teamsUrl}?sig=super-secret-token`;
    vi.stubEnv("TEAMS_WEBHOOK_URL", webhookUrl);
    fake.failNext(TEAMS_ROUTES.webhook, 1, 503);

    const errorSpy = vi
      .spyOn(logger, "error")
      .mockImplementation(
        () => undefined as unknown as ReturnType<typeof logger.error>,
      );

    await expect(
      sendTeamsCard({
        title: "Alert",
        text: "Webhook failure test",
      }),
    ).resolves.toBeUndefined();

    expect(fake.teams.cards()).toEqual([]);
    expect(fake.lastRequest(TEAMS_ROUTES.webhook)?.status).toBe(503);
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining("503"));
    expect(errorSpy).not.toHaveBeenCalledWith(
      expect.stringContaining("super-secret-token"),
    );
  });

  it("logs and swallows network errors without throwing", async () => {
    vi.stubEnv(
      "TEAMS_WEBHOOK_URL",
      "http://127.0.0.1:1/teams/webhook?sig=secret",
    );
    const errorSpy = vi
      .spyOn(logger, "error")
      .mockImplementation(
        () => undefined as unknown as ReturnType<typeof logger.error>,
      );

    await expect(
      sendTeamsCard({
        title: "Alert",
        text: "Network failure test",
      }),
    ).resolves.toBeUndefined();

    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining("Teams webhook request failed:"),
    );
    expect(errorSpy).not.toHaveBeenCalledWith(
      expect.stringContaining("secret"),
    );
  });
});

describe("instrumentation env alert", () => {
  it("posts the boot-time env failure through the same Adaptive Card builder", async () => {
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    vi.stubEnv("APP_ENV", "development");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("TEAMS_WEBHOOK_URL", fake.teamsUrl);
    vi.spyOn(console, "log").mockImplementation(() => {});

    await expect(register()).rejects.toThrow(
      /Invalid or missing environment variables/,
    );

    expect(fake.teams.cardCount).toBe(1);
    const card = fake.teams.lastCard();
    expect(card?.version).toBe("1.4");
    expect(card?.title).toBe("B2B portal: missing environment variables");
    expect(card?.text).toContain("DATABASE_URL");
    expect(card?.text).not.toContain("<b>");
    expect(card?.facts).toEqual([]);
    expect(card?.action).toBeNull();
  });
});
