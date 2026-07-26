import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";
import { type FormValue, parseFormEncoded } from "./encoding";
import { KAJABI_PREFIX, KajabiFake } from "./kajabi-fake";
import {
  type FakeReply,
  type FakeRequest,
  matchRoute,
  type Route,
  routeKey,
} from "./router";
import { SCALEWAY_TEM_PREFIX, ScalewayFake } from "./scaleway-fake";
import { StripeFake } from "./stripe-fake";

export type { FormValue } from "./encoding";
export type {
  KajabiContactSeed,
  KajabiCourseSeed,
  KajabiOfferSeed,
  KajabiProductSeed,
} from "./kajabi-fake";
export type { EmailAddress, RecordedEmail } from "./scaleway-fake";
export type {
  SeededProduct,
  StripeCouponSeed,
  StripeCustomerSeed,
  StripeProductSeed,
  StripePromotionCodeSeed,
} from "./stripe-fake";

/**
 * One in-process HTTP server emulating Stripe, Kajabi and Scaleway.
 *
 * Point `STRIPE_API_BASE_URL` at `stripeUrl`, `KAJABI_API_BASE_URL` at
 * `kajabiUrl` and `SCALEWAY_API_BASE_URL` at `scalewayUrl` and the app talks to
 * this server instead of the real services, with no other production code
 * involved: statefulness, fault injection and traffic recording all live here.
 *
 * Both apps read their base URL when their module is first imported, so set the
 * environment variables before importing anything that pulls in
 * `@/lib/integrations/stripe`.
 */

export interface RecordedRequest {
  /** Route name, for example `"POST /v1/customers"`. Matches `failNext`. */
  route: string;
  method: string;
  path: string;
  /** Merged query string and form body parameters. */
  input: Record<string, FormValue>;
  /** Parsed JSON body, for JSON:API (Kajabi) requests. */
  json: unknown;
  status: number;
  /** True when this request was failed by an armed `failNext`. */
  injectedFailure: boolean;
  at: number;
}

export interface FakeServicesOptions {
  /** Defaults to 0, which picks a random free port. */
  port?: number;
  /** Defaults to `127.0.0.1`. */
  host?: string;
}

const CONTROL_PREFIX = "/__control";

/**
 * A queued failure: `skip` matching requests are let through first, then the
 * next one fails with `status`.
 */
type ArmedFault = { skip: number; status: number };

function isKajabiRoute(pattern: string): boolean {
  return pattern.startsWith(KAJABI_PREFIX);
}

function isScalewayRoute(pattern: string): boolean {
  return pattern.startsWith(SCALEWAY_TEM_PREFIX);
}

function faultBody(pattern: string, status: number): unknown {
  if (isKajabiRoute(pattern)) {
    return {
      errors: [{ status: String(status), title: "Injected failure" }],
    };
  }

  if (isScalewayRoute(pattern)) {
    return {
      type: status >= 500 ? "internal_server_error" : "invalid_arguments",
      message: "Injected failure",
      status_code: status,
    };
  }

  return {
    error: {
      type: status >= 500 ? "api_error" : "invalid_request_error",
      message: "Injected failure",
    },
  };
}

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    request.on("error", reject);
  });
}

export class FakeServices {
  readonly stripe = new StripeFake();
  readonly kajabi = new KajabiFake();
  readonly scaleway = new ScalewayFake();

  private readonly routes: Route[] = [
    ...this.stripe.routes,
    ...this.kajabi.routes,
    ...this.scaleway.routes,
  ];
  private readonly host: string;
  private readonly requestedPort: number;
  private server: Server | null = null;
  private boundPort = 0;
  private faults = new Map<string, ArmedFault[]>();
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

    const server = createServer((request, response) => {
      void this.handle(request, response);
    });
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

  stop(): Promise<void> {
    const server = this.server;

    if (!server) {
      return Promise.resolve();
    }

    this.server = null;
    this.boundPort = 0;
    server.closeAllConnections();

    return new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }

  /** Clears all emulated state, armed faults and recorded traffic. */
  reset(): void {
    this.stripe.reset();
    this.kajabi.reset();
    this.scaleway.reset();
    this.faults.clear();
    this.recorded = [];
  }

  /**
   * Arms the next `times` requests to `route` to fail with `status`, after
   * which normal behavior resumes automatically. Repeated calls queue up, so
   * arming a 500 then a 429 fails the next two requests in that order.
   *
   * `route` is a route name as produced by `routeKeys()`, for example
   * `"POST /v1/invoices/:id/finalize"`. Unknown names throw immediately so a
   * typo cannot quietly turn into a test that never injects anything.
   */
  failNext(route: string, times = 1, status = 500): void {
    if (!this.routeKeys().includes(route)) {
      throw new Error(`Unknown fake route: ${route}`);
    }

    if (times < 1) {
      return;
    }

    const queue = this.faults.get(route) ?? [];
    for (let index = 0; index < times; index++) {
      queue.push({ skip: 0, status });
    }
    this.faults.set(route, queue);
  }

  /**
   * Arms the `nth` (1-based) matching request from now on to fail with
   * `status`, letting the ones before it through. `failNth(route, 1)` is
   * `failNext(route)`; `failNth(route, 2)` fails the second request only, which
   * is how a test targets one item of a batch that hits the same route once per
   * item.
   */
  failNth(route: string, nth: number, status = 500): void {
    if (!this.routeKeys().includes(route)) {
      throw new Error(`Unknown fake route: ${route}`);
    }

    if (nth < 1) {
      return;
    }

    const queue = this.faults.get(route) ?? [];
    queue.push({ skip: nth - 1, status });
    this.faults.set(route, queue);
  }

  /** Every route name the fake serves, in matching order. */
  routeKeys(): string[] {
    return this.routes.map(routeKey);
  }

  /** Recorded traffic, oldest first, optionally narrowed to one route name. */
  requests(route?: string): RecordedRequest[] {
    return route
      ? this.recorded.filter((entry) => entry.route === route)
      : [...this.recorded];
  }

  requestCount(route: string): number {
    return this.requests(route).length;
  }

  lastRequest(route: string): RecordedRequest | undefined {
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

  /** Base URL of the HTTP control plane, for out-of-process tests. */
  get controlUrl(): string {
    return `${this.url}${CONTROL_PREFIX}`;
  }

  private takeFault(route: string): number | undefined {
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

    return head.status;
  }

  private async handle(
    incoming: IncomingMessage,
    response: ServerResponse,
  ): Promise<void> {
    try {
      const url = new URL(incoming.url ?? "/", "http://fake.local");
      const method = incoming.method ?? "GET";
      const rawBody = await readBody(incoming);

      if (url.pathname.startsWith(CONTROL_PREFIX)) {
        const reply = this.handleControl(method, url, rawBody);
        this.send(response, reply);
        return;
      }

      const match = matchRoute(this.routes, method, url.pathname);

      if (!match) {
        this.send(response, {
          status: 404,
          body: {
            error: {
              type: "invalid_request_error",
              message: `Unrecognized request URL (${method}: ${url.pathname}).`,
            },
          },
          headers: { "stripe-should-retry": "false" },
        });
        return;
      }

      const contentType = String(incoming.headers["content-type"] ?? "");
      const isJson = contentType.includes("json");

      const request: FakeRequest = {
        method,
        path: url.pathname,
        params: match.params,
        input: {
          ...parseFormEncoded(url.search.replace(/^\?/, "")),
          ...(isJson ? {} : parseFormEncoded(rawBody)),
        },
        json: isJson && rawBody ? this.parseJson(rawBody) : null,
        rawBody,
        headers: incoming.headers,
      };

      const key = routeKey(match.route);
      const reply = this.execute(match.route, request);

      this.recorded.push({
        route: key,
        method,
        path: url.pathname,
        input: request.input,
        json: request.json,
        status: reply.status,
        injectedFailure: reply.headers?.["x-fake-injected"] === "true",
        at: Date.now(),
      });

      this.send(response, reply);
    } catch (error) {
      this.send(response, {
        status: 500,
        body: {
          error: {
            type: "api_error",
            message: error instanceof Error ? error.message : "Fake failure",
          },
        },
      });
    }
  }

  private parseJson(raw: string): unknown {
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      return null;
    }
  }

  private execute(route: Route, request: FakeRequest): FakeReply {
    const key = routeKey(route);
    const fault = this.takeFault(key);

    if (fault !== undefined) {
      return {
        status: fault,
        body: faultBody(route.pattern, fault),
        headers: {
          "x-fake-injected": "true",
          "stripe-should-retry": "false",
        },
      };
    }

    const unauthorized = isKajabiRoute(route.pattern)
      ? this.kajabi.authenticate(request)
      : isScalewayRoute(route.pattern)
        ? this.scaleway.authenticate(request)
        : this.stripe.authenticate(request);

    return unauthorized ?? route.handler(request);
  }

  /**
   * HTTP mirror of `failNext`, `reset` and `requests`, so a test running in a
   * different process can drive the fake without a reference to this object.
   */
  private handleControl(method: string, url: URL, rawBody: string): FakeReply {
    const action = url.pathname.slice(CONTROL_PREFIX.length);

    if (method === "POST" && action === "/reset") {
      this.reset();
      return { status: 200, body: { ok: true } };
    }

    if (method === "POST" && action === "/fail-next") {
      const payload = this.parseJson(rawBody);

      if (
        typeof payload !== "object" ||
        payload === null ||
        Array.isArray(payload)
      ) {
        return { status: 400, body: { error: "Expected a JSON object" } };
      }

      const body = payload as {
        route?: unknown;
        times?: unknown;
        status?: unknown;
      };

      if (typeof body.route !== "string") {
        return { status: 400, body: { error: "route must be a string" } };
      }

      try {
        this.failNext(
          body.route,
          typeof body.times === "number" ? body.times : 1,
          typeof body.status === "number" ? body.status : 500,
        );
      } catch (error) {
        return {
          status: 400,
          body: { error: error instanceof Error ? error.message : "Bad route" },
        };
      }

      return { status: 200, body: { ok: true } };
    }

    if (method === "GET" && action === "/requests") {
      const route = url.searchParams.get("route") ?? undefined;
      return { status: 200, body: { requests: this.requests(route) } };
    }

    if (method === "GET" && action === "/routes") {
      return { status: 200, body: { routes: this.routeKeys() } };
    }

    return { status: 404, body: { error: `Unknown control route: ${action}` } };
  }

  private send(response: ServerResponse, reply: FakeReply): void {
    const payload = JSON.stringify(reply.body ?? {});

    response.writeHead(reply.status, {
      "content-type": "application/json",
      "content-length": Buffer.byteLength(payload),
      ...reply.headers,
    });
    response.end(payload);
  }
}

/** Creates and starts a fake server. */
export async function startFakeServices(
  options: FakeServicesOptions = {},
): Promise<FakeServices> {
  return await new FakeServices(options).start();
}
