import { Scalar } from "@scalar/hono-api-reference";
import { Hono } from "hono";

const referenceRouter = new Hono();

referenceRouter.get(
  "/",
  Scalar({
    theme: "deepSpace" as const,
    hideDownloadButton: false,
    defaultOpenAllTags: true,
    // Points at the document generated from the route definitions instead of a
    // hand-maintained spec object.
    sources: [{ url: "/api/v0/openapi.json" }],
    metaData: {
      title: "ArjanCodes Business API Reference",
      description:
        "The ArjanCodes Business API provides access to a variety of resources for managing your organization's courses and seats. This API is designed to be used by authenticated users who have access to an organization's data.",
    },
  }),
);

export { referenceRouter };
