import { Organization } from "@prisma/client";
import { createFactory } from "hono/factory";

type Env = {
  Variables: {
    organization: Organization | null;
  };
};

export const factory = createFactory<Env>();
