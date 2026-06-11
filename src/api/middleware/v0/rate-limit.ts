import { createMiddleware } from "hono/factory";
import type { Env } from "@/api/types";
import { checkRateLimit, getClientIp } from "@/lib/middleware/rate-limit";

// Per-identity request budget (per trailing minute) for the public `/api/v0`
// surface. More generous than the auth-action limit because API integrations
// make many calls; it only brakes egregious flooding.
const API_LIMIT = 60;

/**
 * Rate-limits the public API by a stable identity: the API key when present
 * (the natural per-integration identifier), otherwise the load-balancer-observed
 * client IP for unauthenticated requests. Runs before auth so credential-guessing
 * floods are braked too. With no key and no trustworthy IP it does not limit.
 */
export const rateLimitMiddleware = createMiddleware<Env>(async (c, next) => {
  const apiKey = c.req.header("X-API-KEY");
  const ip = getClientIp(c.req.header("x-forwarded-for"));
  const identity = apiKey ? `key:${apiKey}` : ip ? `ip:${ip}` : null;

  if (identity) {
    const { success, limit, remaining } = checkRateLimit(
      `api:${identity}`,
      API_LIMIT,
    );
    c.header("X-RateLimit-Limit", String(limit));
    c.header("X-RateLimit-Remaining", String(remaining));

    if (!success) {
      return c.json(
        { message: "Too many requests, please try again later." },
        429,
      );
    }
  }

  return next();
});
