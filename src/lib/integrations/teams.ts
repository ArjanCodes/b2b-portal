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

export function buildTeamsCard(input: TeamsCardInput): TeamsWebhookPayload {
  const body: AdaptiveCardBodyElement[] = [
    {
      type: "TextBlock",
      text: input.title,
      weight: "Bolder",
      size: "Medium",
      wrap: true,
    },
    {
      type: "TextBlock",
      text: input.text,
      wrap: true,
    },
  ];

  if (input.facts && input.facts.length > 0) {
    body.push({
      type: "FactSet",
      facts: input.facts.map((fact) => ({
        title: fact.label,
        value: fact.value,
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

export async function sendTeamsCard(input: TeamsCardInput): Promise<void> {
  const webhookUrl = process.env.TEAMS_WEBHOOK_URL?.trim();
  if (!webhookUrl) {
    return;
  }

  const payload = buildTeamsCard(input);

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      await logTeamsError(
        `Teams webhook request failed with status ${response.status}`,
      );
    }
  } catch (error) {
    await logTeamsError(
      `Teams webhook request failed: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}
