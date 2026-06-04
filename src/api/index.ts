import { courseRouter } from "@/features/courses/api";
import { referenceRouter } from "@/api/routers/v0/reference";
import { cors } from "hono/cors";
import { factory } from "./factory";
import { rateLimitMiddleware } from "@/api/middleware/v0/rate-limit";
import { learnersRouter } from "@/features/learners/api";

const app = factory
  .createApp()
  .basePath("/api")
  .use(
    cors({
      origin: "*",
      allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
      allowHeaders: ["Content-Type", "X-API-KEY", "X-APP-ID"],
      credentials: true,
    }),
  )
  .use(rateLimitMiddleware);

const routes = app
  .route("/v0/courses", courseRouter)
  .route("/v0/learners", learnersRouter)
  .route("/v0/reference", referenceRouter);

type AppType = typeof routes;

export { app, type AppType };
