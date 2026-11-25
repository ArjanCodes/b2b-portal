import type { Organization } from "@prisma/client";

export type Env = {
  Variables: {
    organization: Organization;
  };
};
