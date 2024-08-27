import { LRUCache } from "lru-cache";
import { NextResponse, type NextRequest } from "next/server";

type RequestAttempt = {
  timestamp: number;
};

const rateLimitOptions: LRUCache.Options<string, RequestAttempt[], unknown> = {
  max: 50,
  ttl: 1000 * 60,
};

const rateLimiter = new LRUCache(rateLimitOptions);

export function rateLimitMiddleware(
  request: NextRequest,
  options?: {
    limit?: number;
  },
) {
  const key =
    request.headers.get("x-real-ip") ||
    request.headers.get("x-forwarded-for") ||
    request.ip;

  const currentTime = Date.now();

  if (!key) {
    return NextResponse.next();
  }

  const attempts = rateLimiter.get(key) || [];

  // Clean up old attempts
  const recentAttempts = attempts.filter(
    (attempt) => currentTime - attempt.timestamp < rateLimitOptions.ttl!,
  );
  rateLimiter.set(key, recentAttempts);

  if (recentAttempts.length >= (options?.limit || 5)) {
    // limit to 5 attempts per minute
    return new NextResponse("Too many requests, please try again later.", {
      status: 429,
    });
  }

  recentAttempts.push({ timestamp: currentTime });
  rateLimiter.set(key, recentAttempts);

  const response = NextResponse.next();

  response.headers.set("X-RateLimit-Limit", String(rateLimitOptions.max));
  response.headers.set(
    "X-RateLimit-Remaining",
    String(rateLimitOptions.max! - recentAttempts.length),
  );

  return response;
}
