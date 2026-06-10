import { OpenAPIHono } from "@hono/zod-openapi";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { errorToResponse, formatValidationError } from "@/api/errors";
import { rateLimitMiddleware } from "@/api/middleware/v0/rate-limit";
import {
  openApiDocument,
  registerSecuritySchemes,
} from "@/api/openapi-config";
import { referenceRouter } from "@/api/routers/v0/reference";
import type { Env } from "@/api/types";
import { courseRouter } from "@/features/courses/api";
import { learnersRouter } from "@/features/learners/api";

/**
 * The v0 API. Built on `OpenAPIHono` so the document is generated from the same
 * route definitions that run at request time. A single `defaultHook` turns every
 * failed request-validation into the public `{ message, fields }` shape, and a
 * single `onError` maps thrown domain/HTTP errors to their status — replacing
 * the per-handler validators and try/catch ladders.
 *
 * Routes are registered without the `/api/v0` prefix so the generated paths read
 * `/courses`, `/learners`, … and the prefix lives in the document's server URL.
 * The outer Hono app re-adds it at mount time.
 */
const v0 = new OpenAPIHono<Env>({
  defaultHook: (result, c) => {
    if (!result.success) {
      return c.json(
        formatValidationError(result.error, result.target),
        400,
      );
    }
  },
});

v0.use(rateLimitMiddleware);

v0.route("/courses", courseRouter);
v0.route("/learners", learnersRouter);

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
      allowHeaders: ["Content-Type", "X-API-KEY", "X-APP-ID"],
      credentials: true,
    }),
  )
  .route("/v0", v0);

export { app };
