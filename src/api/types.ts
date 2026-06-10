import type { Organization } from "@prisma/client";

/**
 * The typed Hono environment shared by every `OpenAPIHono` instance and every
 * middleware in the public v0 API. The auth middleware populates
 * `Variables.organization`; handlers read it via `c.get("organization")`.
 * Declared once here so the middleware and the routers share a single source of
 * truth (replaces the old `createFactory<Env>()` instance).
 */
export type Env = {
  Variables: {
    organization: Organization;
  };
};
