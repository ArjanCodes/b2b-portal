import { createServer } from "node:net";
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
import { logger } from "@/lib/helpers/logger";
import {
  buildTeamsCard,
  escapeMarkdown,
  REDACTED_EMAIL,
  redactSensitive,
  sendTeamsCard,
} from "@/lib/integrations/teams";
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
  it("builds an Adaptive Card 1.5 envelope with a colored header band, summary, facts and styled buttons", () => {
    const payload = buildTeamsCard({
      color: "warning",
      title: "Order needs approval",
      summary: "Acme Corp ordered 5 seats of Pro Course.",
      facts: [{ title: "Seats", value: "5" }],
      buttons: [
        {
          label: "Finalize invoice",
          url: "https://dashboard.stripe.com/acct_test/invoices/in_1",
          style: "positive",
        },
        { label: "Open portal", url: "https://business.arjancodes.com" },
      ],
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
            version: "1.5",
            body: [
              {
                type: "Container",
                style: "warning",
                bleed: true,
                spacing: "None",
                items: [
                  {
                    type: "ColumnSet",
                    columns: [
                      {
                        type: "Column",
                        width: "auto",
                        verticalContentAlignment: "Center",
                        items: [
                          {
                            type: "TextBlock",
                            text: "⚠",
                            size: "ExtraLarge",
                            weight: "Bolder",
                            color: "warning",
                            spacing: "None",
                          },
                        ],
                      },
                      {
                        type: "Column",
                        width: "stretch",
                        verticalContentAlignment: "Center",
                        items: [
                          {
                            type: "TextBlock",
                            text: "Order needs approval",
                            weight: "Bolder",
                            size: "Medium",
                            color: "warning",
                            wrap: true,
                            spacing: "None",
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
              {
                type: "TextBlock",
                text: "Acme Corp ordered 5 seats of Pro Course.",
                wrap: true,
                spacing: "Medium",
              },
              {
                type: "FactSet",
                spacing: "Medium",
                facts: [{ title: "Seats", value: "5" }],
              },
            ],
            actions: [
              {
                type: "Action.OpenUrl",
                title: "Finalize invoice",
                url: "https://dashboard.stripe.com/acct_test/invoices/in_1",
                style: "positive",
              },
              {
                type: "Action.OpenUrl",
                title: "Open portal",
                url: "https://business.arjancodes.com",
              },
            ],
          },
        },
      ],
    });
  });

  it("omits the FactSet and actions when there are none", () => {
    const card = buildTeamsCard({
      color: "good",
      title: "Done",
      summary: "Nothing to add.",
      facts: [],
      buttons: [],
    }).attachments[0].content;

    expect(card.body).toHaveLength(2);
    expect(card.actions).toBeUndefined();
  });

  it.each([
    ["attention", "⚠"],
    ["warning", "⚠"],
    ["good", "✓"],
    ["accent", "ⓘ"],
    ["default", "ⓘ"],
  ] as const)("shows the %s icon as %s", (color, icon) => {
    const card = buildTeamsCard({ color, title: "T", summary: "S" })
      .attachments[0].content;

    expect(JSON.stringify(card.body[0])).toContain(`"text":"${icon}"`);
  });

  it("leaves template punctuation unescaped", () => {
    const card = buildTeamsCard({
      color: "accent",
      title: "Quote requested (draft)",
      summary: "Acme ordered 1 seat - see below.",
    });

    expect(JSON.stringify(card)).not.toMatch(/\\\\[()-]/);
  });
});

describe("redactSensitive", () => {
  it.each([
    "nina@acme.test",
    "Nina.Doe+b2b@sub.acme.co.uk",
    escapeMarkdown("a_b*c@my-site.example.com"),
  ])("masks %s inside free text", (email) => {
    expect(redactSensitive(`Contact ${email} today`)).toBe(
      `Contact ${REDACTED_EMAIL} today`,
    );
  });

  it("keeps an @ that is not part of an email", () => {
    expect(redactSensitive("Acme @ Home")).toBe("Acme @ Home");
  });

  it("masks emails in every string of the card before it is sent", () => {
    const email = "nina@acme.test";
    const card = buildTeamsCard({
      color: "warning",
      title: `Title ${email}`,
      summary: `Summary ${email}`,
      facts: [{ title: `Fact ${email}`, value: `Value ${email}` }],
      buttons: [{ label: `Button ${email}`, url: `mailto:${email}` }],
    });

    expect(JSON.stringify(card)).not.toContain("@");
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
      color: "default",
      title: "Should not send",
      summary: "Webhook URL is unset.",
    });

    expect(fake.teams.cards()).toEqual([]);
    expect(fake.requestCount(TEAMS_ROUTES.webhook)).toBe(0);
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it("posts the card when TEAMS_WEBHOOK_URL is set, even in development", async () => {
    vi.stubEnv("APP_ENV", "development");
    vi.stubEnv("TEAMS_WEBHOOK_URL", fake.teamsUrl);

    await sendTeamsCard({
      color: "warning",
      title: "New account waits for approval",
      summary: "Acme Corp created an account.",
      facts: [{ title: "Organization", value: "Acme Corp" }],
    });

    expect(fake.teams.cardCount).toBe(1);
    expect(fake.teams.lastCard()).toMatchObject({
      version: "1.5",
      style: "warning",
      texts: [
        "⚠",
        "New account waits for approval",
        "Acme Corp created an account.",
      ],
      facts: [{ title: "Organization", value: "Acme Corp" }],
      actions: [],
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
        color: "attention",
        title: "Alert",
        summary: "Webhook failure test",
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
    const probe = createServer();
    await new Promise<void>((resolve) => probe.listen(0, "127.0.0.1", resolve));
    const probeAddress = probe.address();
    const closedPort =
      typeof probeAddress === "object" && probeAddress ? probeAddress.port : 0;
    await new Promise<void>((resolve) => probe.close(() => resolve()));
    vi.stubEnv(
      "TEAMS_WEBHOOK_URL",
      `http://127.0.0.1:${closedPort}/teams/webhook?sig=secret`,
    );
    const errorSpy = vi
      .spyOn(logger, "error")
      .mockImplementation(
        () => undefined as unknown as ReturnType<typeof logger.error>,
      );

    await expect(
      sendTeamsCard({
        color: "attention",
        title: "Alert",
        summary: "Network failure test",
      }),
    ).resolves.toBeUndefined();

    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining("Teams webhook request failed:"),
    );
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining("ECONNREFUSED"),
    );
    expect(errorSpy).not.toHaveBeenCalledWith(
      expect.stringContaining("secret"),
    );
  });

  it("gives up after five seconds when the server never answers, so callers do not hang", async () => {
    const sockets = new Set<import("node:net").Socket>();
    let connected: () => void = () => undefined;
    const connection = new Promise<void>((resolve) => {
      connected = resolve;
    });
    const server = createServer((socket) => {
      sockets.add(socket);
      socket.on("error", () => undefined);
      connected();
    });
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    const address = server.address();
    const port = typeof address === "object" && address ? address.port : 0;
    vi.stubEnv("TEAMS_WEBHOOK_URL", `http://127.0.0.1:${port}/hook?sig=secret`);
    const errorSpy = vi
      .spyOn(logger, "error")
      .mockImplementation(
        () => undefined as unknown as ReturnType<typeof logger.error>,
      );
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
      const controller = new AbortController();
      setTimeout(
        () => controller.abort(new DOMException("timed out", "TimeoutError")),
        ms,
      );
      return controller.signal;
    });

    let settled = false;
    const sending = sendTeamsCard({
      color: "attention",
      title: "Alert",
      summary: "Stalled endpoint",
    }).finally(() => {
      settled = true;
    });
    await connection;

    await vi.advanceTimersByTimeAsync(4_999);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await expect(sending).resolves.toBeUndefined();
    vi.useRealTimers();

    for (const socket of sockets) socket.destroy();
    await new Promise<void>((resolve) => server.close(() => resolve()));

    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining("Teams webhook request failed:"),
    );
    expect(errorSpy).not.toHaveBeenCalledWith(
      expect.stringContaining("secret"),
    );
  });

  it("never logs the webhook URL when the value is not a valid URL", async () => {
    vi.stubEnv(
      "TEAMS_WEBHOOK_URL",
      "prod-01.westeurope.logic.azure.com/workflows/abc/invoke?sig=TOP-SECRET",
    );
    const errorSpy = vi
      .spyOn(logger, "error")
      .mockImplementation(
        () => undefined as unknown as ReturnType<typeof logger.error>,
      );
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(
      sendTeamsCard({ color: "attention", title: "Alert", summary: "Bad URL" }),
    ).resolves.toBeUndefined();

    expect(errorSpy).toHaveBeenCalledTimes(1);
    for (const spy of [errorSpy, consoleSpy]) {
      expect(JSON.stringify(spy.mock.calls)).not.toContain("TOP-SECRET");
      expect(JSON.stringify(spy.mock.calls)).not.toContain("westeurope");
    }
    expect(fake.requestCount(TEAMS_ROUTES.webhook)).toBe(0);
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
    expect(fake.teams.lastCard()).toMatchObject({
      version: "1.5",
      style: "attention",
      texts: [
        "⚠",
        "Portal failed to start",
        expect.stringContaining("environment validation failed"),
      ],
      facts: [
        { title: "Environment", value: "development" },
        {
          title: "Invalid variables",
          value: expect.stringContaining("DATABASE\\_URL"),
        },
      ],
      actions: [],
    });
  });

  it("names the invalid variables but never their values", async () => {
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    vi.stubEnv("APP_ENV", "development");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("TEAMS_WEBHOOK_URL", fake.teamsUrl);
    vi.stubEnv("STRIPE_API_BASE_URL", "not-a-url-but-SECRET-VALUE");
    vi.spyOn(console, "log").mockImplementation(() => {});

    await expect(register()).rejects.toThrow();

    const card = JSON.stringify(fake.teams.lastCard()?.content);
    expect(card).toContain("STRIPE\\\\_API\\\\_BASE\\\\_URL");
    expect(card).not.toContain("SECRET-VALUE");
  });

  it("still posts the card when APP_ENV is invalid, because the logger is loaded lazily", async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    vi.stubEnv("APP_ENV", "bogus");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("TEAMS_WEBHOOK_URL", fake.teamsUrl);
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});

    const { register: freshRegister } = await import(
      "../../../instrumentation"
    );

    await expect(freshRegister()).rejects.toThrow(
      /Invalid or missing environment variables/,
    );
    expect(fake.teams.cardCount).toBe(1);
  });
});
