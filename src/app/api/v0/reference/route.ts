import { ApiReference } from "@scalar/nextjs-api-reference";
import { spec } from "./spec";

const config = {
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
      "The ArjanCodes Business API provides access to a variety of resources for managing your organization's products and seats. This API is designed to be used by authenticated users who have access to an organization's data.",
  },
};

export const GET = ApiReference(config);
