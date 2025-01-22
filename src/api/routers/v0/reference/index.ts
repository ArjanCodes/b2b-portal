import { factory } from "@/api/factory";
import { apiReference, ApiReferenceOptions } from "@scalar/hono-api-reference";
import { spec } from "./spec";

const referenceRouter = factory.createApp();

const config: ApiReferenceOptions = {
  theme: "deepSpace" as const,
  hideDownloadButton: true,
  defaultOpenAllTags: true,
  authentication: {},
  spec: {
    content: spec,
  },
  metaData: {
    title: "ArjanCodes Business API Reference",
    description:
      "The ArjanCodes Business API provides access to a variety of resources for managing your organization's courses and seats. This API is designed to be used by authenticated users who have access to an organization's data.",
  },
};

referenceRouter.get("/", apiReference(config));

export { referenceRouter };
