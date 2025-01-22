import {
  validateApiCredentialsSession,
  validateBrowserSession,
} from "@/lib/auth/session";
import { getOrganizationById } from "@/lib/crud/organizations";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";

export const authMiddleware = createMiddleware(async (c, next) => {
  const { user } = await validateBrowserSession();
  if (user) {
    c.set("organization", await getOrganizationById(user.organizationId));
    return next();
  }

  // If browser session is invalid, check API session
  const appId = c.req.header("X-APP-ID") || "";
  const apiKey = c.req.header("X-API-KEY") || "";
  if (!appId || !apiKey) {
    throw new HTTPException(401, {
      message: "Invalid API credentials",
    });
  }
  const organization = await validateApiCredentialsSession(appId, apiKey);
  if (!organization) {
    throw new HTTPException(401, {
      message: "Invalid API credentials",
    });
  }
  c.set("organization", organization);
  return next();
});
