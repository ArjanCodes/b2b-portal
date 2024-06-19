import { LRUCache } from "lru-cache";
import { NextResponse, type NextRequest } from "next/server";

// type Options = {
//     uniqueTokenPerInterval?: number; // max number of unique tokens in the time period
//     interval?: number; // interval in milliseconds
//     limit: number; // max number of requests within interval
//   };

//   export default function rateLimit(options?: Options) {
//     const tokenCache = new LRUCache({
//       max: options?.uniqueTokenPerInterval || 50,
//       ttl: options?.interval || 60 * 1000,
//     });

//     return {
//       check: (token: string, limit = options?.limit || 100) => {
//         const tokenCount = (tokenCache.get(token) as number[]) || [0];
//         if (tokenCount[0] === 0) {
//           tokenCache.set(token, tokenCount);
//         }
//         tokenCount[0] += 1;

//         const currentUsage = tokenCount[0];
//         const isRateLimited = currentUsage >= limit;

//         return {
//           isRateLimited,
//           currentUsage,
//           limit,
//         };
//       },
//     };
//   }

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
  }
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
    (attempt) => currentTime - attempt.timestamp < rateLimitOptions.ttl!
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

  return NextResponse.next();
}
