import { courseRouter } from "@/server/routers/courses";
import { referenceRouter } from "@/server/routers/reference";
import { Organization } from "@prisma/client";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { handle } from "hono/vercel";

export const runtime = "nodejs";

type Variables = {
  organization: Organization;
};

const app = new Hono<{
  Variables: Variables;
}>()
  .basePath("/api/v1")
  .use(cors());

app.route("/courses", courseRouter);

app.route("/reference", referenceRouter);

export const GET = handle(app);
