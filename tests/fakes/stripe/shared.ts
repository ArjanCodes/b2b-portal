import { asStringArray } from "../encoding";
import type { FakeReply, FakeRequest } from "../service";

/**
 * What every Stripe resource module needs from the others: the error and list
 * envelopes, and the lookup-or-404 guard that fronts almost every handler.
 */

export const DEFAULT_CURRENCY = "eur";

export function nowInSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

/**
 * Errors carry Stripe's envelope so the SDK raises the real error classes, and
 * always `stripe-should-retry: false` so an injected failure is seen by the
 * caller instead of being swallowed by the SDK's automatic retries.
 */
export function stripeError(
  status: number,
  type: string,
  message: string,
  code?: string,
): FakeReply {
  return {
    status,
    body: {
      error: {
        type,
        message,
        ...(code ? { code } : {}),
      },
    },
    headers: { "stripe-should-retry": "false" },
  };
}

export function resourceMissing(message: string): FakeReply {
  return stripeError(404, "invalid_request_error", message, "resource_missing");
}

export function invalidRequest(message: string): FakeReply {
  return stripeError(400, "invalid_request_error", message);
}

/** A serialized resource, which is what a handler answers with when it works. */
export function ok(body: unknown): FakeReply {
  return { status: 200, body };
}

/** Stripe's list envelope. */
export function list(
  data: unknown[],
  url: string,
  hasMore = false,
): Record<string, unknown> {
  return { object: "list", data, has_more: hasMore, url };
}

/**
 * Stripe's cursor pagination over a list already in its final order: skip up
 * to and including `startingAfter`, take `limit`, and report whether items
 * remain after the page.
 */
export function paginate<Item extends { id: string }>(
  items: Item[],
  limit: number,
  startingAfter: string | undefined,
): { page: Item[]; hasMore: boolean } {
  const start = startingAfter
    ? items.findIndex((item) => item.id === startingAfter) + 1
    : 0;

  return {
    page: items.slice(start, start + limit),
    hasMore: start + limit < items.length,
  };
}

export function expandsTo(request: FakeRequest, field: string): boolean {
  return asStringArray(request.input.expand).some((entry) =>
    entry.includes(field),
  );
}

/**
 * Hands the record to `handle`, or answers with the `resource_missing` 404
 * Stripe raises for an unknown id. Every resource module wraps this in a guard
 * named after its own resource.
 */
export function withRecord<Value>(
  records: Map<string, Value>,
  id: string,
  label: string,
  handle: (record: Value) => FakeReply,
): FakeReply {
  const record = records.get(id);

  return record === undefined
    ? resourceMissing(`No such ${label}: '${id}'`)
    : handle(record);
}
