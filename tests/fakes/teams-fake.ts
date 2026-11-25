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
}

export interface RecordedTeamsCard {
  id: string;
  version: string;
  title: string;
  text: string;
  facts: RecordedTeamsFact[];
  action: RecordedTeamsAction | null;
  actionUrl: string | null;
  at: number;
}

function errorCodeForStatus(status: number): string {
  if (status >= 500) return "InternalServerError";
  if (status === 429) return "TooManyRequests";
  if (status === 404) return "WorkflowNotFound";
  return "InvalidRequestContent";
}

function teamsError(status: number, message: string): FakeReply {
  return {
    status,
    body: {
      error: {
        code: errorCodeForStatus(status),
        message,
      },
    },
  };
}

function readFacts(body: unknown[]): RecordedTeamsFact[] {
  const facts: RecordedTeamsFact[] = [];

  for (const element of body) {
    if (
      !isRecord(element) ||
      element.type !== "FactSet" ||
      !Array.isArray(element.facts)
    ) {
      continue;
    }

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

  return facts;
}

function readTextBlocks(body: unknown[]): string[] {
  const blocks: string[] = [];

  for (const element of body) {
    if (
      isRecord(element) &&
      element.type === "TextBlock" &&
      typeof element.text === "string"
    ) {
      blocks.push(element.text);
    }
  }

  return blocks;
}

function readOpenUrlAction(actions: unknown): RecordedTeamsAction | null {
  if (!Array.isArray(actions)) {
    return null;
  }

  for (const action of actions) {
    if (
      isRecord(action) &&
      action.type === "Action.OpenUrl" &&
      typeof action.title === "string" &&
      typeof action.url === "string"
    ) {
      return { title: action.title, url: action.url };
    }
  }

  return null;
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

  errorEnvelope(status: number, message: string): FakeReply {
    return teamsError(status, message);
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

    if (!isRecord(json)) {
      return teamsError(400, "Expected a JSON object body.");
    }

    if (json.type !== "message") {
      return teamsError(400, 'Expected envelope type "message".');
    }

    if (!Array.isArray(json.attachments) || json.attachments.length === 0) {
      return teamsError(400, "Expected a non-empty attachments array.");
    }

    const attachment = json.attachments[0];
    if (
      !isRecord(attachment) ||
      attachment.contentType !== ADAPTIVE_CARD_CONTENT_TYPE ||
      !isRecord(attachment.content)
    ) {
      return teamsError(
        400,
        `Expected an attachment with contentType "${ADAPTIVE_CARD_CONTENT_TYPE}" and an AdaptiveCard content object.`,
      );
    }

    const card = attachment.content;
    if (
      card.type !== "AdaptiveCard" ||
      typeof card.version !== "string" ||
      !Array.isArray(card.body)
    ) {
      return teamsError(
        400,
        'Expected AdaptiveCard content with type "AdaptiveCard", string version, and body array.',
      );
    }

    const textBlocks = readTextBlocks(card.body);
    const facts = readFacts(card.body);
    const action = readOpenUrlAction(card.actions);
    const id = randomUUID();

    this.cardLog.push({
      id,
      version: card.version,
      title: textBlocks[0] ?? "",
      text: textBlocks[1] ?? "",
      facts,
      action,
      actionUrl: action?.url ?? null,
      at: Date.now(),
    });

    return {
      status: 202,
      bytes: new Uint8Array(),
      headers: { "x-ms-workflow-run-id": id },
    };
  }
}
