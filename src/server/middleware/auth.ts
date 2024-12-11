import {
  validateApiCredentialsSession,
  validateBrowserSession,
} from "@/lib/auth/session";
import { getOrganizationById } from "@/lib/crud/organizations";
import { createMiddleware } from "hono/factory";

export const authMiddleware = createMiddleware(async (c, next) => {
  const { user } = await validateBrowserSession();
  if (user) {
    c.set("organization", await getOrganizationById(user.organizationId));
    return next();
  }

  // If browser session is invalid, check API session
  const appId = c.req.header("X-APP-ID") || "";
  const apiKey = c.req.header("X-API-KEY") || "";
  const organization = await validateApiCredentialsSession(appId, apiKey);
  if (!organization) {
    return c.json({ message: "Unauthorized" }, { status: 401 });
  }
  c.set("organization", organization);
  return next();
});
