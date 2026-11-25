import { createMiddleware } from "hono/factory";
import type { Env } from "@/api/types";
import { checkRateLimit, getClientIp } from "@/lib/middleware/rate-limit";

const API_REQUESTS_PER_MINUTE = 60;

export const rateLimitMiddleware = createMiddleware<Env>(async (c, next) => {
  const apiKey = c.req.header("X-API-KEY");
  const ip = getClientIp(c.req.header("x-forwarded-for"));
  const identity = apiKey ? `key:${apiKey}` : ip ? `ip:${ip}` : null;

  if (identity) {
    const { success, limit, remaining } = checkRateLimit(
      `api:${identity}`,
      API_REQUESTS_PER_MINUTE,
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
