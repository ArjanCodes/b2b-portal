import { Scalar } from "@scalar/hono-api-reference";
import { Hono } from "hono";

const referenceRouter = new Hono();

referenceRouter.get(
  "/",
  // Scalar writes a bare <html>; declare the language for screen readers.
  async (c, next) => {
    await next();
    const html = await c.res.text();
    c.res = new Response(html.replace("<html>", '<html lang="en">'), {
      status: c.res.status,
      headers: c.res.headers,
    });
  },
  Scalar({
    theme: "deepSpace" as const,
    hideDownloadButton: false,
    defaultOpenAllTags: true,
    sources: [{ url: "/api/v0/openapi.json" }],
    metaData: {
      title: "ArjanCodes Business API Reference",
      description:
        "The ArjanCodes Business API provides access to a variety of resources for managing your organization's courses, seats and orders. This API is designed to be used by authenticated users who have access to an organization's data.",
    },
  }),
);

export { referenceRouter };
