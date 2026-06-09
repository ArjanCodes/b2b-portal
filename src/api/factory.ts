import type { Organization } from "@prisma/client";
import { createFactory } from "hono/factory";

type Env = {
  Variables: {
    organization: Organization;
  };
};

export const factory = createFactory<Env>();
