import { courseRouter } from "@/api/routers/v0/courses";
import { referenceRouter } from "@/api/routers/v0/reference";
import { config } from "@/config";
import { hc } from "hono/client";
import { cors } from "hono/cors";
import { factory } from "./factory";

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
  );

const routes = app
  .route("/v0/courses", courseRouter)
  .route("/v0/reference", referenceRouter);

type AppType = typeof routes;
const honoClient = hc<AppType>(config.url);

export { app, honoClient, type AppType };
