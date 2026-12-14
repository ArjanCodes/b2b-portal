import { OpenAPIHono } from "@hono/zod-openapi";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { errorToResponse, formatValidationError } from "@/api/errors";
import { rateLimitMiddleware } from "@/api/middleware/v0/rate-limit";
import { openApiDocument, registerSecuritySchemes } from "@/api/openapi-config";
import { referenceRouter } from "@/api/routers/v0/reference";
import type { Env } from "@/api/types";
import { courseRouter } from "@/features/courses/api";
import { learnersRouter } from "@/features/learners/api";
import { ordersRouter } from "@/features/orders/api";
import { organizationRouter } from "@/features/organizations/api";
import { quotesRouter } from "@/features/quotes/api";

// Register routes without /api/v0 so OpenAPIHono emits /courses and /learners; the prefix lives in servers[0].url.
const v0 = new OpenAPIHono<Env>({
  defaultHook: (result, c) => {
    if (!result.success) {
      return c.json(formatValidationError(result.error, result.target), 400);
    }
  },
});

// Before any auth, so credential-guessing floods are braked too.
v0.use(rateLimitMiddleware);

v0.route("/courses", courseRouter);
v0.route("/learners", learnersRouter);
v0.route("/orders", ordersRouter);
v0.route("/organization", organizationRouter);
v0.route("/quotes", quotesRouter);

registerSecuritySchemes(v0);

v0.doc31("/openapi.json", openApiDocument);

v0.route("/reference", referenceRouter);

v0.onError((err, c) => {
  const { status, body } = errorToResponse(err);
  return c.json(body, status);
});

const app = new Hono()
  .basePath("/api")
  .use(
    cors({
      origin: "*",
      allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
      allowHeaders: [
        "Content-Type",
        "X-API-KEY",
        "X-APP-ID",
        "Idempotency-Key",
      ],
      credentials: true,
    }),
  )
  .route("/v0", v0);

export { app };
