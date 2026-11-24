import { LRUCache } from "lru-cache";

const WINDOW_MS = 1000 * 60;

// Per-instance in-memory store: deliberate best-effort brake on Cloud Run, not a shared quota.
// `max` is large on purpose so a flood of new keys cannot evict a real client's counter and reset its limit.
const store = new LRUCache<string, number[]>({
  max: 10_000,
  ttl: WINDOW_MS,
});

export type RateLimitResult = {
  success: boolean;
  limit: number;
  remaining: number;
};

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

// GCP External ALB appends "<real client IP>, <LB IP>" to X-Forwarded-For, so
// ips.at(-2) is the trusted client IP (safe because Cloud Run ingress only allows the LB).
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
