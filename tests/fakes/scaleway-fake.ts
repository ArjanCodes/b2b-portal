import { randomUUID } from "node:crypto";
import { SCALEWAY_ROUTES, SCALEWAY_TEM_PREFIX } from "./routes";
import {
  type FakeReply,
  type FakeRequest,
  type FakeService,
  isRecord,
  type RouteHandlers,
} from "./service";

/**
 * Stateful emulation of the one Scaleway surface the app talks to: the
 * Transactional Email `createEmail` call.
 *
 * The Scaleway SDK builds its URLs as `${apiURL}${path}`, so `apiURL` is the
 * bare origin of this server (`SCALEWAY_API_BASE_URL`) and the route below is
 * exactly what `Tem.v1alpha1.API#createEmail` hits:
 * `/transactional-email/v1alpha1/regions/<region>/emails`.
 *
 * Every accepted email is recorded rather than delivered, which is what turns
 * "the app sent a mail" into something a spec can assert on. `sendMail` in the
 * app swallows failures by design, so without this the only trace of a mail was
 * a 401 in the log.
 */

/** An address as the API models it: an email plus an optional display name. */
export interface EmailAddress {
  email: string;
  name?: string;
}

/** One accepted `createEmail` call, in the shape a spec wants to read it. */
export interface RecordedEmail {
  /** Scaleway's id for the mail, as handed back to the caller. */
  id: string;
  region: string;
  from: EmailAddress;
  /** Recipient addresses, in request order. */
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  html: string;
  text: string;
  projectId: string | null;
  headers: Record<string, string>;
  at: number;
}

function asText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function readAddress(value: unknown): EmailAddress | null {
  if (!isRecord(value) || typeof value.email !== "string") {
    return null;
  }

  return typeof value.name === "string"
    ? { email: value.email, name: value.name }
    : { email: value.email };
}

function readAddresses(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((entry) => {
    const address = readAddress(entry);
    return address ? [address.email] : [];
  });
}

function readHeaders(value: unknown): Record<string, string> {
  if (!Array.isArray(value)) {
    return {};
  }

  const headers: Record<string, string> = {};

  for (const entry of value) {
    if (
      isRecord(entry) &&
      typeof entry.key === "string" &&
      typeof entry.value === "string"
    ) {
      headers[entry.key] = entry.value;
    }
  }

  return headers;
}

/** The error envelope the Scaleway SDK parses out of a failed response. */
function scalewayError(
  status: number,
  type: string,
  message: string,
): FakeReply {
  return { status, body: { type, message, status_code: status } };
}

type ScalewayRouteKey = (typeof SCALEWAY_ROUTES)[keyof typeof SCALEWAY_ROUTES];

export class ScalewayFake implements FakeService {
  readonly name = "scaleway";
  readonly prefix = SCALEWAY_TEM_PREFIX;

  private emailLog: RecordedEmail[] = [];

  readonly routes = {
    [SCALEWAY_ROUTES.sendEmail]: (request) => this.createEmail(request),
  } satisfies RouteHandlers<ScalewayRouteKey>;

  reset(): void {
    this.emailLog = [];
  }

  /**
   * Every route needs the secret key in `X-Auth-Token`, the way the real API
   * does, so a client that lost its credentials fails loudly here instead of
   * looking like a working integration that sends nothing.
   */
  authenticate(request: FakeRequest): FakeReply | null {
    const token = request.headers["x-auth-token"];

    if (typeof token === "string" && token.length > 0) {
      return null;
    }

    return scalewayError(
      401,
      "denied_authentication",
      "authentication is denied",
    );
  }

  errorEnvelope(status: number, message: string): FakeReply {
    return scalewayError(
      status,
      status >= 500 ? "internal_server_error" : "invalid_arguments",
      message,
    );
  }

  /** Emails accepted since the last reset, oldest first. */
  emails(): RecordedEmail[] {
    return [...this.emailLog];
  }

  /** Emails whose `to` contains `address`, compared case-insensitively. */
  emailsTo(address: string): RecordedEmail[] {
    const wanted = address.toLowerCase();
    return this.emailLog.filter((email) =>
      email.to.some((recipient) => recipient.toLowerCase() === wanted),
    );
  }

  lastEmail(): RecordedEmail | undefined {
    return this.emailLog.at(-1);
  }

  get emailCount(): number {
    return this.emailLog.length;
  }

  private createEmail(request: FakeRequest): FakeReply {
    const json = request.json;

    if (!isRecord(json)) {
      return scalewayError(
        400,
        "invalid_arguments",
        "expected a JSON object body",
      );
    }

    const from = readAddress(json.from);
    const to = readAddresses(json.to);

    if (!from || to.length === 0) {
      return scalewayError(
        400,
        "invalid_arguments",
        "from and at least one to address are required",
      );
    }

    const recorded: RecordedEmail = {
      id: randomUUID(),
      region: request.params.region,
      from,
      to,
      cc: readAddresses(json.cc),
      bcc: readAddresses(json.bcc),
      subject: asText(json.subject),
      html: asText(json.html),
      text: asText(json.text),
      projectId: typeof json.project_id === "string" ? json.project_id : null,
      headers: readHeaders(json.additional_headers),
      at: Date.now(),
    };

    this.emailLog.push(recorded);

    return { status: 200, body: { emails: this.serialize(recorded) } };
  }

  /**
   * The API answers with one `Email` per recipient. Only the fields the SDK's
   * unmarshaller reads are filled in; anything it does not find comes back
   * `undefined`, which is a valid `Email` as far as the caller is concerned.
   */
  private serialize(email: RecordedEmail): Record<string, unknown>[] {
    const timestamp = new Date(email.at).toISOString();

    return email.to.map((recipient, index) => ({
      id: `${email.id}-${index}`,
      message_id: `<${email.id}-${index}@fake.tem.scaleway>`,
      project_id: email.projectId,
      mail_from: email.from.email,
      mail_rcpt: recipient,
      rcpt_to: recipient,
      rcpt_type: "to",
      subject: email.subject,
      status: "new",
      status_details: null,
      try_count: 0,
      last_tries: [],
      flags: [],
      created_at: timestamp,
      updated_at: timestamp,
    }));
  }
}
