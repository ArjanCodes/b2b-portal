export type TeamsCardFact = {
  label: string;
  value: string;
};

export type TeamsCardAction = {
  label: string;
  url: string;
};

export type TeamsCardInput = {
  title: string;
  text: string;
  facts?: readonly TeamsCardFact[];
  action?: TeamsCardAction;
};

export type AdaptiveCardTextBlock = {
  type: "TextBlock";
  text: string;
  weight?: "Bolder";
  size?: "Medium";
  wrap: true;
};

export type AdaptiveCardFactSet = {
  type: "FactSet";
  facts: { title: string; value: string }[];
};

export type AdaptiveCardBodyElement =
  | AdaptiveCardTextBlock
  | AdaptiveCardFactSet;

export type AdaptiveCardOpenUrlAction = {
  type: "Action.OpenUrl";
  title: string;
  url: string;
};

export type AdaptiveCard = {
  $schema: "http://adaptivecards.io/schemas/adaptive-card.json";
  type: "AdaptiveCard";
  version: "1.4";
  body: AdaptiveCardBodyElement[];
  actions?: AdaptiveCardOpenUrlAction[];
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

export function escapeMarkdown(text: string): string {
  return text.replace(/[\\`*_~[\]()#>!|<-]/g, "\\$&");
}

export function buildTeamsCard(input: TeamsCardInput): TeamsWebhookPayload {
  const body: AdaptiveCardBodyElement[] = [
    {
      type: "TextBlock",
      text: escapeMarkdown(input.title),
      weight: "Bolder",
      size: "Medium",
      wrap: true,
    },
    {
      type: "TextBlock",
      text: escapeMarkdown(input.text),
      wrap: true,
    },
  ];

  if (input.facts && input.facts.length > 0) {
    body.push({
      type: "FactSet",
      facts: input.facts.map((fact) => ({
        title: escapeMarkdown(fact.label),
        value: escapeMarkdown(fact.value),
      })),
    });
  }

  const content: AdaptiveCard = {
    $schema: "http://adaptivecards.io/schemas/adaptive-card.json",
    type: "AdaptiveCard",
    version: "1.4",
    body,
    ...(input.action
      ? {
          actions: [
            {
              type: "Action.OpenUrl",
              title: input.action.label,
              url: input.action.url,
            },
          ],
        }
      : {}),
  };

  return {
    type: "message",
    attachments: [
      {
        contentType: "application/vnd.microsoft.card.adaptive",
        contentUrl: null,
        content,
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
