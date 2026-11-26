import { randomUUID } from "node:crypto";
import { TEAMS_PREFIX, TEAMS_ROUTES } from "./routes";
import {
  type FakeReply,
  type FakeRequest,
  type FakeService,
  isRecord,
  type RouteHandlers,
} from "./service";

const ADAPTIVE_CARD_CONTENT_TYPE = "application/vnd.microsoft.card.adaptive";

export interface RecordedTeamsFact {
  title: string;
  value: string;
}

export interface RecordedTeamsAction {
  title: string;
  url: string;
  style: string | null;
}

export interface RecordedTeamsCard {
  id: string;
  version: string;
  style: string | null;
  texts: string[];
  facts: RecordedTeamsFact[];
  actions: RecordedTeamsAction[];
  content: Record<string, unknown>;
  at: number;
}

function walk(
  elements: unknown[],
  visit: (element: Record<string, unknown>) => void,
): void {
  for (const element of elements) {
    if (!isRecord(element)) continue;
    visit(element);
    for (const key of ["items", "columns"]) {
      const children = element[key];
      if (Array.isArray(children)) walk(children, visit);
    }
  }
}

function readBody(body: unknown[]) {
  const texts: string[] = [];
  const facts: RecordedTeamsFact[] = [];
  let style: string | null = null;

  walk(body, (element) => {
    if (element.type === "TextBlock" && typeof element.text === "string") {
      texts.push(element.text);
    }
    if (
      element.type === "Container" &&
      style === null &&
      typeof element.style === "string"
    ) {
      style = element.style;
    }
    if (element.type === "FactSet" && Array.isArray(element.facts)) {
      for (const fact of element.facts) {
        if (
          isRecord(fact) &&
          typeof fact.title === "string" &&
          typeof fact.value === "string"
        ) {
          facts.push({ title: fact.title, value: fact.value });
        }
      }
    }
  });

  return { texts, facts, style };
}

function readOpenUrlActions(actions: unknown): RecordedTeamsAction[] {
  if (!Array.isArray(actions)) {
    return [];
  }

  return actions.flatMap((action) =>
    isRecord(action) &&
    action.type === "Action.OpenUrl" &&
    typeof action.title === "string" &&
    typeof action.url === "string"
      ? [
          {
            title: action.title,
            url: action.url,
            style: typeof action.style === "string" ? action.style : null,
          },
        ]
      : [],
  );
}

type TeamsRouteKey = (typeof TEAMS_ROUTES)[keyof typeof TEAMS_ROUTES];

export class TeamsFake implements FakeService {
  readonly name = "teams";
  readonly prefix = TEAMS_PREFIX;

  private cardLog: RecordedTeamsCard[] = [];

  readonly routes = {
    [TEAMS_ROUTES.webhook]: (request) => this.receiveWebhook(request),
  } satisfies RouteHandlers<TeamsRouteKey>;

  reset(): void {
    this.cardLog = [];
  }

  // Workflows incoming webhooks authenticate via the signed URL itself rather
  // than an Authorization header.
  authenticate(_request: FakeRequest): FakeReply | null {
    return null;
  }

  // Fake-only, used for fault injection. The real trigger answers 202 for any JSON body and reports flow failures out of band.
  errorEnvelope(status: number, message: string): FakeReply {
    return { status, body: { message } };
  }

  cards(): RecordedTeamsCard[] {
    return [...this.cardLog];
  }

  lastCard(): RecordedTeamsCard | undefined {
    return this.cardLog.at(-1);
  }

  get cardCount(): number {
    return this.cardLog.length;
  }

  private receiveWebhook(request: FakeRequest): FakeReply {
    const json = request.json;
    const accepted = (id: string): FakeReply => ({
      status: 202,
      bytes: new Uint8Array(),
      headers: { "x-ms-workflow-run-id": id },
    });
    const id = randomUUID();

    if (!isRecord(json) || !Array.isArray(json.attachments)) {
      return accepted(id);
    }

    const attachment = json.attachments[0];
    if (
      !isRecord(attachment) ||
      attachment.contentType !== ADAPTIVE_CARD_CONTENT_TYPE ||
      !isRecord(attachment.content)
    ) {
      return accepted(id);
    }

    const card = attachment.content;
    if (
      card.type !== "AdaptiveCard" ||
      typeof card.version !== "string" ||
      !Array.isArray(card.body)
    ) {
      return accepted(id);
    }

    this.cardLog.push({
      id,
      version: card.version,
      ...readBody(card.body),
      actions: readOpenUrlActions(card.actions),
      content: card,
      at: Date.now(),
    });

    return accepted(id);
  }
}
