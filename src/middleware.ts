import { rateLimitMiddleware } from "@/lib/middleware/rate-limit";
import { type NextRequest } from "next/server";

// This function can be marked `async` if using `await` inside
export function middleware(request: NextRequest) {
  if (
    request.nextUrl.pathname.startsWith("/auth") &&
    request.method === "POST"
  ) {
    return rateLimitMiddleware(request, { limit: 10 });
  }
}
