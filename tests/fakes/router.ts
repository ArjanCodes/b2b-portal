import type { IncomingHttpHeaders } from "node:http";
import type { FormValue } from "./encoding";

/**
 * A request after the server has decoded it. `input` is the merged view of the
 * query string and the request body (body wins), which is what the Stripe SDK
 * effectively means by "parameters": it sends them in the query string for GET
 * and in the body for POST, and handlers should not care which.
 */
export interface FakeRequest {
  method: string;
  /** Full request path, without the query string. */
  path: string;
  /** Values captured from the route pattern, for example `{ id: "cus_1" }`. */
  params: Record<string, string>;
  /** Merged query string and form body parameters. */
  input: Record<string, FormValue>;
  /** Parsed JSON body, for the JSON:API (Kajabi) surface. */
  json: unknown;
  rawBody: string;
  headers: IncomingHttpHeaders;
}

export interface FakeReply {
  status: number;
  body?: unknown;
  headers?: Record<string, string>;
}

export interface Route {
  method: string;
  /** Route pattern with `:name` placeholders, for example `/v1/customers/:id`. */
  pattern: string;
  handler: (request: FakeRequest) => FakeReply;
}

export interface MatchedRoute {
  route: Route;
  params: Record<string, string>;
}

/** The stable name a route is known by: `"POST /v1/customers"`. */
export function routeKey(route: Pick<Route, "method" | "pattern">): string {
  return `${route.method} ${route.pattern}`;
}

function matchPattern(
  pattern: string,
  path: string,
): Record<string, string> | null {
  const patternSegments = pattern.split("/");
  const pathSegments = path.split("/");

  if (patternSegments.length !== pathSegments.length) {
    return null;
  }

  const params: Record<string, string> = {};

  for (let index = 0; index < patternSegments.length; index++) {
    const expected = patternSegments[index];
    const actual = pathSegments[index];

    if (expected.startsWith(":")) {
      if (actual === "") {
        return null;
      }
      params[expected.slice(1)] = decodeURIComponent(actual);
      continue;
    }

    if (expected !== actual) {
      return null;
    }
  }

  return params;
}

/**
 * First match wins, so routes with a literal segment where another route has a
 * placeholder (`/v1/products/search` versus `/v1/products/:id`) must be
 * registered first.
 */
export function matchRoute(
  routes: Route[],
  method: string,
  path: string,
): MatchedRoute | null {
  for (const route of routes) {
    if (route.method !== method) {
      continue;
    }

    const params = matchPattern(route.pattern, path);
    if (params) {
      return { route, params };
    }
  }

  return null;
}
