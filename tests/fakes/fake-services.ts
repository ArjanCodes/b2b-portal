import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { getRequestListener } from "@hono/node-server";
import type { Context } from "hono";
import { Hono } from "hono";
import { type FormValue, parseFormEncoded } from "./encoding";
import { KajabiFake } from "./kajabi-fake";
import { KAJABI_PREFIX, type RouteKey, TEAMS_PREFIX } from "./routes";
import { ScalewayFake } from "./scaleway-fake";
import {
  type FakeHandler,
  type FakeReply,
  type FakeRequest,
  type FakeService,
  splitRouteKey,
} from "./service";
import { StripeFake } from "./stripe";
import { TeamsFake } from "./teams-fake";

export type { FormValue } from "./encoding";
export type {
  KajabiContactSeed,
  KajabiCourseSeed,
  KajabiOfferSeed,
  KajabiProductSeed,
} from "./kajabi-fake";
export type { RouteKey } from "./routes";
export type { EmailAddress, RecordedEmail } from "./scaleway-fake";
export type {
  SeededProduct,
  StripeCouponSeed,
  StripeCustomerSeed,
  StripeProductSeed,
  StripePromotionCodeSeed,
} from "./stripe";
export type {
  RecordedTeamsAction,
  RecordedTeamsCard,
  RecordedTeamsFact,
} from "./teams-fake";

/**
 * One in-process HTTP server emulating Stripe, Kajabi and Scaleway.
 *
 * Point `STRIPE_API_BASE_URL` at `stripeUrl`, `KAJABI_API_BASE_URL` at
 * `kajabiUrl` and `SCALEWAY_API_BASE_URL` at `scalewayUrl` and the app talks to
 * this server instead of the real services, with no other production code
 * involved: statefulness, fault injection and traffic recording all live here.
 *
 * The services themselves are behind the `FakeService` contract, so nothing
 * below special-cases one of them: routing, authentication and error envelopes
 * are all driven off `FakeService.routes` and `FakeService.prefix`.
 *
 * Both apps read their base URL when their module is first imported, so set the
 * environment variables before importing anything that pulls in
 * `@/lib/integrations/stripe`.
 */

export interface RecordedRequest {
  /**
   * Route name, for example `"POST /v1/customers"`. Matches `failNext`. A
   * request that hit no route is recorded under its literal path instead, so
   * a stray call still shows up in `requests()`.
   */
  route: string;
  method: string;
  path: string;
  /** Merged query string and form body parameters. */
  input: Record<string, FormValue>;
  /** Parsed JSON body, for JSON:API (Kajabi) requests. */
  json: unknown;
  status: number;
  /** True when this request was failed by an armed `failNext` or `failNth`. */
  injectedFailure: boolean;
  at: number;
}

export interface FakeServicesOptions {
  /** Defaults to 0, which picks a random free port. */
  port?: number;
  /** Defaults to `127.0.0.1`. */
  host?: string;
}

/**
 * A queued failure: `skip` matching requests are let through first, then the
 * next one fails with `status` and `message`.
 *
 * `failNext` and `failNth` push onto the same per-route queue and only ever
 * differ in the `skip` they arm, which is what makes them compose: entries fire
 * strictly in the order they were armed, each one counting down its own `skip`
 * against the requests that reach it, and an entry is dropped once it fires.
 * So `failNext(route, 2)` then `failNth(route, 3)` fails the first two
 * requests, lets the next two through, and fails the fifth.
 */
interface ArmedFault {
  skip: number;
  status: number;
  message: string;
}

const INJECTED_FAILURE_MESSAGE = "Injected failure";

/** What `execute` decided, with the injected-failure flag in band. */
interface Outcome {
  reply: FakeReply;
  injectedFailure: boolean;
}

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

/**
 * Decodes a request into the shape handlers expect. `params` comes from the
 * matched route, and is empty for a request that matched nothing.
 */
async function readRequest(
  c: Context,
  params: Record<string, string>,
): Promise<FakeRequest> {
  const url = new URL(c.req.url);
  const rawBody = await c.req.text();
  const isJson = (c.req.header("content-type") ?? "").includes("json");

  return {
    method: c.req.method,
    path: url.pathname,
    params,
    input: {
      ...parseFormEncoded(url.search.replace(/^\?/, "")),
      ...(isJson ? {} : parseFormEncoded(rawBody)),
    },
    json: isJson && rawBody ? parseJson(rawBody) : null,
    rawBody,
    headers: c.req.header(),
  };
}

function send(reply: FakeReply): Response {
  if (reply.bytes) {
    return new Response(reply.bytes, {
      status: reply.status,
      headers: reply.headers,
    });
  }

  return Response.json(reply.body ?? {}, {
    status: reply.status,
    headers: reply.headers,
  });
}

export class FakeServices {
  readonly stripe = new StripeFake();
  readonly kajabi = new KajabiFake();
  readonly scaleway = new ScalewayFake();
  readonly teams = new TeamsFake();

  private readonly services: FakeService[] = [
    this.stripe,
    this.kajabi,
    this.scaleway,
    this.teams,
  ];
  private readonly knownRoutes = new Set<string>(
    this.services.flatMap((service) => Object.keys(service.routes)),
  );
  private readonly app = this.buildApp();
  private readonly host: string;
  private readonly requestedPort: number;
  private server: Server | null = null;
  private boundPort = 0;
  private readonly faults = new Map<string, ArmedFault[]>();
  private recorded: RecordedRequest[] = [];

  constructor(options: FakeServicesOptions = {}) {
    this.host = options.host ?? "127.0.0.1";
    this.requestedPort = options.port ?? 0;
  }

  /** Starts listening. Resolves once the port is bound. */
  start(): Promise<this> {
    if (this.server) {
      throw new Error("FakeServices is already started");
    }

    // `overrideGlobalObjects` is off because this server shares a process with
    // the app under test, which must keep the platform's Request and Response.
    const server = createServer(
      getRequestListener(this.app.fetch, { overrideGlobalObjects: false }),
    );
    this.server = server;

    return new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(this.requestedPort, this.host, () => {
        const address = server.address() as AddressInfo;
        this.boundPort = address.port;
        server.removeListener("error", reject);
        resolve(this);
      });
    });
  }

  /** Stops listening. `port` and `url` stay readable until the close lands. */
  async stop(): Promise<void> {
    const server = this.server;

    if (!server) {
      return;
    }

    server.closeAllConnections();

    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });

    this.server = null;
    this.boundPort = 0;
  }

  /** Clears all emulated state, armed faults and recorded traffic. */
  reset(): void {
    for (const service of this.services) {
      service.reset();
    }
    this.faults.clear();
    this.recorded = [];
  }

  /**
   * Arms the next `times` requests to `route` to fail with `status` and
   * `message`, in the owning service's error envelope, after which normal
   * behavior resumes automatically. Repeated calls queue up, so
   * arming a 500 then a 429 fails the next two requests in that order.
   *
   * `route` is one of the names in `routes.ts`, for example
   * `STRIPE_ROUTES.finalizeInvoice`. Unknown names throw immediately so a typo
   * cannot quietly turn into a test that never injects anything.
   */
  failNext(
    route: RouteKey,
    times = 1,
    status = 500,
    message = INJECTED_FAILURE_MESSAGE,
  ): void {
    this.assertKnownRoute(route);

    for (let index = 0; index < times; index++) {
      this.arm(route, { skip: 0, status, message });
    }
  }

  /**
   * Arms the `nth` (1-based) matching request from now on to fail with
   * `status`, letting the ones before it through. `failNth(route, 1)` is
   * `failNext(route)`; `failNth(route, 2)` fails the second request only, which
   * is how a test targets one item of a batch that hits the same route once per
   * item.
   */
  failNth(route: RouteKey, nth: number, status = 500): void {
    this.assertKnownRoute(route);

    if (nth < 1) {
      return;
    }

    this.arm(route, {
      skip: nth - 1,
      status,
      message: INJECTED_FAILURE_MESSAGE,
    });
  }

  /** Recorded traffic, oldest first, optionally narrowed to one route name. */
  requests(route?: RouteKey): RecordedRequest[] {
    if (route === undefined) {
      return [...this.recorded];
    }

    this.assertKnownRoute(route);

    return this.recorded.filter((entry) => entry.route === route);
  }

  requestCount(route: RouteKey): number {
    return this.requests(route).length;
  }

  lastRequest(route: RouteKey): RecordedRequest | undefined {
    return this.requests(route).at(-1);
  }

  get port(): number {
    if (!this.server) {
      throw new Error("FakeServices is not started");
    }
    return this.boundPort;
  }

  /** Origin of the server, for example `http://127.0.0.1:53271`. */
  get url(): string {
    return `http://${this.host}:${this.port}`;
  }

  /** Value for `STRIPE_API_BASE_URL`. The SDK appends `/v1` itself. */
  get stripeUrl(): string {
    return this.url;
  }

  /** Value for `KAJABI_API_BASE_URL`, including the version prefix. */
  get kajabiUrl(): string {
    return `${this.url}${KAJABI_PREFIX}`;
  }

  /**
   * Value for `SCALEWAY_API_BASE_URL`. The SDK appends the full
   * `/transactional-email/v1alpha1/...` path itself.
   */
  get scalewayUrl(): string {
    return this.url;
  }

  get teamsUrl(): string {
    return `${this.url}${TEAMS_PREFIX}/webhook`;
  }

  /**
   * Every route of every service, plus a fallback that answers in the envelope
   * of whichever service owns the prefix. Hono gives a literal segment
   * precedence over a placeholder, so `/v1/products/search` wins over
   * `/v1/products/:id` no matter what order they are registered in.
   */
  private buildApp(): Hono {
    const app = new Hono();

    for (const service of this.services) {
      for (const [key, handler] of Object.entries(service.routes) as [
        RouteKey,
        FakeHandler,
      ][]) {
        const { method, pattern } = splitRouteKey(key);

        app.on(method, pattern, async (c) => {
          const request = await readRequest(c, c.req.param());
          const outcome = this.execute(service, key, handler, request);
          this.record(key, request, outcome);
          return send(outcome.reply);
        });
      }
    }

    app.notFound(async (c) => {
      const request = await readRequest(c, {});
      const reply = this.unhandledPathReply(
        request.path,
        404,
        `Unrecognized request URL (${request.method}: ${request.path}).`,
      );

      this.record(`${request.method} ${request.path}`, request, {
        reply,
        injectedFailure: false,
      });

      return send(reply);
    });

    app.onError((error, c) =>
      send(
        this.unhandledPathReply(
          new URL(c.req.url).pathname,
          500,
          error.message || "Fake failure",
        ),
      ),
    );

    return app;
  }

  /**
   * An error for a path no handler answered. It still uses the envelope of the
   * service that owns the prefix, so the client parses it rather than choking
   * on a shape from a different vendor.
   */
  private unhandledPathReply(
    path: string,
    status: number,
    message: string,
  ): FakeReply {
    const owner = this.services.find((service) =>
      path.startsWith(service.prefix),
    );

    return (
      owner?.errorEnvelope(status, message) ?? { status, body: { message } }
    );
  }

  private execute(
    service: FakeService,
    key: RouteKey,
    handler: FakeHandler,
    request: FakeRequest,
  ): Outcome {
    const fault = this.takeFault(key);

    if (fault !== undefined) {
      return {
        reply: service.errorEnvelope(fault.status, fault.message),
        injectedFailure: true,
      };
    }

    return {
      reply: service.authenticate(request) ?? handler(request),
      injectedFailure: false,
    };
  }

  private record(route: string, request: FakeRequest, outcome: Outcome): void {
    this.recorded.push({
      route,
      method: request.method,
      path: request.path,
      input: request.input,
      json: request.json,
      status: outcome.reply.status,
      injectedFailure: outcome.injectedFailure,
      at: Date.now(),
    });
  }

  private assertKnownRoute(route: RouteKey): void {
    if (!this.knownRoutes.has(route)) {
      throw new Error(`Unknown fake route: ${route}`);
    }
  }

  private arm(route: RouteKey, fault: ArmedFault): void {
    const queue = this.faults.get(route) ?? [];
    queue.push(fault);
    this.faults.set(route, queue);
  }

  private takeFault(route: RouteKey): ArmedFault | undefined {
    const queue = this.faults.get(route);

    if (!queue || queue.length === 0) {
      return undefined;
    }

    const head = queue[0];

    // A fault armed for a later request lets this one through and moves one
    // step closer to firing.
    if (head.skip > 0) {
      head.skip -= 1;
      return undefined;
    }

    queue.shift();

    if (queue.length === 0) {
      this.faults.delete(route);
    }

    return head;
  }
}

/** Creates and starts a fake server. */
export async function startFakeServices(
  options: FakeServicesOptions = {},
): Promise<FakeServices> {
  return await new FakeServices(options).start();
}
