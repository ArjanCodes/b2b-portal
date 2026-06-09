import { apiReference } from "@scalar/hono-api-reference";
import { factory } from "@/api/factory";
import { spec } from "./spec";

const referenceRouter = factory.createApp();

referenceRouter.get(
  "/",
  apiReference({
    theme: "deepSpace" as const,
    hideDownloadButton: false,
    defaultOpenAllTags: true,
    spec: {
      content: spec,
    },
    metaData: {
      title: "ArjanCodes Business API Reference",
      description:
        "The ArjanCodes Business API provides access to a variety of resources for managing your organization's courses and seats. This API is designed to be used by authenticated users who have access to an organization's data.",
    },
  }),
);

export { referenceRouter };
