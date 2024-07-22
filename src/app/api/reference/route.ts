import { ApiReference } from "@scalar/nextjs-api-reference";
import { spec } from "./v0/spec";

const config = {
  spec: {
    content: spec,
  },
};

export const GET = ApiReference(config);
