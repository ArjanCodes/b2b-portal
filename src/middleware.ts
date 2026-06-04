import { rateLimitMiddleware } from "@/lib/middleware/rate-limit";
import { type NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  // Scoped to /auth/* via the matcher below; only POSTs are rate limited.
  if (request.method === "POST") {
    return rateLimitMiddleware(request, { limit: 10 });
  }
}

export const config = {
  matcher: "/auth/:path*",
};
