import { LRUCache } from "lru-cache";

const WINDOW_MS = 1000 * 60;

/**
 * In-memory, per-process sliding-window counter store.
 *
 * On Cloud Run this lives per-instance and resets on cold start / scale events,
 * so the limiter is intentionally **best-effort** (a light abuse brake), not a
 * shared quota. Entries self-expire via `ttl`; `max` is only a memory backstop
 * and is deliberately large so a flood of new keys can never evict a legitimate
 * client's counter to reset it.
 */
const store = new LRUCache<string, number[]>({
  max: 10_000,
  ttl: WINDOW_MS,
});

export type RateLimitResult = {
  success: boolean;
  limit: number;
  remaining: number;
};

/**
 * Records a hit for `key` and reports whether it is within `limit` requests over
 * the trailing window. Surface-agnostic: callers (server actions, the Hono API)
 * decide how to respond to `success === false`.
 */
export function checkRateLimit(key: string, limit: number): RateLimitResult {
  const now = Date.now();
  const recent = (store.get(key) ?? []).filter((t) => now - t < WINDOW_MS);

  if (recent.length >= limit) {
    store.set(key, recent);
    return { success: false, limit, remaining: 0 };
  }

  recent.push(now);
  store.set(key, recent);
  return { success: true, limit, remaining: limit - recent.length };
}

/**
 * Extracts the trusted client IP from an `X-Forwarded-For` header value.
 *
 * On GCP the external Application Load Balancer rewrites XFF to:
 *   `<client-supplied…>, <real client IP>, <load-balancer IP>`
 * Only the entries the load balancer appends are trustworthy — the last is the
 * LB itself, the second-to-last is the IP Google observed for the connection.
 * Everything to its left is client-supplied and spoofable, so we must never read
 * `[0]`. This is only safe because Cloud Run ingress is locked to "Internal and
 * Cloud Load Balancing": the `*.run.app` URL cannot be hit directly to forge the
 * whole chain. In non-proxied contexts (local dev) there is a single entry, which
 * we use as-is.
 */
export function getClientIp(
  xForwardedFor: string | null | undefined,
): string | null {
  if (!xForwardedFor) return null;
  const ips = xForwardedFor
    .split(",")
    .map((ip) => ip.trim())
    .filter(Boolean);
  if (ips.length === 0) return null;
  return ips.at(-2) ?? ips.at(-1) ?? null;
}
