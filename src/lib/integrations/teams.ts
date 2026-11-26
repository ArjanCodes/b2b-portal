export type TeamsCardColor =
  | "default"
  | "accent"
  | "good"
  | "warning"
  | "attention";

export type TeamsCardFact = {
  title: string;
  value: string;
};

export type TeamsCardButton = {
  label: string;
  url: string;
  style?: "positive" | "destructive";
};

export type TeamsCardInput = {
  title: string;
  summary: string;
  color: TeamsCardColor;
  facts?: readonly TeamsCardFact[];
  buttons?: readonly TeamsCardButton[];
};

type TextBlock = {
  type: "TextBlock";
  text: string;
  wrap?: true;
  weight?: "Bolder";
  size?: "Medium" | "ExtraLarge";
  color?: TeamsCardColor;
  spacing?: "None" | "Medium";
};

type Column = {
  type: "Column";
  width: "auto" | "stretch";
  verticalContentAlignment?: "Center";
  items: TextBlock[];
};

type Container = {
  type: "Container";
  style: TeamsCardColor;
  bleed: true;
  spacing: "None";
  items: [{ type: "ColumnSet"; columns: Column[] }];
};

type FactSet = {
  type: "FactSet";
  spacing: "Medium";
  facts: TeamsCardFact[];
};

type OpenUrlAction = {
  type: "Action.OpenUrl";
  title: string;
  url: string;
  style?: "positive" | "destructive";
};

export type AdaptiveCard = {
  $schema: "http://adaptivecards.io/schemas/adaptive-card.json";
  type: "AdaptiveCard";
  version: "1.5";
  body: (Container | TextBlock | FactSet)[];
  actions?: OpenUrlAction[];
};

export type TeamsWebhookPayload = {
  type: "message";
  attachments: [
    {
      contentType: "application/vnd.microsoft.card.adaptive";
      contentUrl: null;
      content: AdaptiveCard;
    },
  ];
};

const WEBHOOK_TIMEOUT_MS = 5_000;

const HEADER_ICON: Record<TeamsCardColor, string> = {
  attention: "⚠",
  warning: "⚠",
  good: "✓",
  accent: "ⓘ",
  default: "ⓘ",
};

// Backslashes are allowed so an address that was Markdown-escaped first is still caught.
const EMAIL_PATTERN =
  /[\w.!#$%&'*+/=?^`{|}~\\-]+@[\w\\-]+(?:\.[\w\\-]+)*\.[A-Za-z]{2,}/g;

export const REDACTED_EMAIL = "[redacted-email]";

export function redactSensitive(text: string): string {
  return text.replace(EMAIL_PATTERN, REDACTED_EMAIL);
}

export function escapeMarkdown(text: string): string {
  return text.replace(/[\\`*_~[\]()#>!|<-]/g, "\\$&");
}

export function buildTeamsCard(input: TeamsCardInput): TeamsWebhookPayload {
  const { color } = input;
  const clean = redactSensitive;

  const body: AdaptiveCard["body"] = [
    {
      type: "Container",
      style: color,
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
                  text: HEADER_ICON[color],
                  size: "ExtraLarge",
                  weight: "Bolder",
                  color,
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
                  text: clean(input.title),
                  weight: "Bolder",
                  size: "Medium",
                  color,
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
      text: clean(input.summary),
      wrap: true,
      spacing: "Medium",
    },
  ];

  if (input.facts && input.facts.length > 0) {
    body.push({
      type: "FactSet",
      spacing: "Medium",
      facts: input.facts.map((fact) => ({
        title: clean(fact.title),
        value: clean(fact.value),
      })),
    });
  }

  const actions = input.buttons?.map(
    (button): OpenUrlAction => ({
      type: "Action.OpenUrl",
      title: clean(button.label),
      url: clean(button.url),
      ...(button.style ? { style: button.style } : {}),
    }),
  );

  return {
    type: "message",
    attachments: [
      {
        contentType: "application/vnd.microsoft.card.adaptive",
        contentUrl: null,
        content: {
          $schema: "http://adaptivecards.io/schemas/adaptive-card.json",
          type: "AdaptiveCard",
          version: "1.5",
          body,
          ...(actions && actions.length > 0 ? { actions } : {}),
        },
      },
    ],
  };
}

async function logTeamsError(message: string): Promise<void> {
  // Lazy-load logger so boot-time alerts still work when APP_ENV itself is invalid.
  try {
    const { logger } = await import("@/lib/helpers/logger");
    logger.error(message);
  } catch {
    console.error(message);
  }
}

function describeFetchError(error: unknown): string {
  if (!(error instanceof Error)) {
    return "unknown error";
  }
  const code =
    error.cause instanceof Error && "code" in error.cause
      ? String(error.cause.code)
      : undefined;
  return code ? `${error.message} (${code})` : error.message;
}

export async function sendTeamsCard(input: TeamsCardInput): Promise<void> {
  const webhookUrl = process.env.TEAMS_WEBHOOK_URL?.trim();
  if (!webhookUrl) {
    return;
  }

  if (!URL.canParse(webhookUrl)) {
    await logTeamsError("Teams webhook request skipped: invalid webhook URL");
    return;
  }

  const payload = buildTeamsCard(input);

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
    });

    if (!response.ok) {
      await logTeamsError(
        `Teams webhook request failed with status ${response.status}`,
      );
    }
  } catch (error) {
    await logTeamsError(
      `Teams webhook request failed: ${describeFetchError(error)}`,
    );
  }
}
