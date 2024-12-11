import { config } from "@/config";
import { courseRouter } from "@/server/routers/courses";
import { referenceRouter } from "@/server/routers/reference";
import { Organization } from "@prisma/client";
import { Hono } from "hono";
import { hc } from "hono/client";
import { cors } from "hono/cors";

export type ContextVariables = {
  organization: Organization;
};

const app = new Hono<{
  Variables: ContextVariables;
}>()
  .basePath("/api/v1")
  .use(
    cors({
      origin: "*",
      allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
      allowHeaders: ["Content-Type", "X-API-KEY", "X-APP-ID"],
      credentials: true,
    }),
  );

const routes = app
  .route("/courses", courseRouter)
  .route("/reference", referenceRouter);

type AppType = typeof routes;
const client = hc<AppType>(config.url);

export { app, client, type AppType };
