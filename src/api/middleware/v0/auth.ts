import { factory } from "@/api/factory";
import {
  validateApiCredentialsSession,
  validateBrowserSession,
} from "@/lib/auth/session";
import { getOrganizationById } from "@/lib/crud/organizations";

export const authMiddleware = factory.createMiddleware(async (c, next) => {
  const { user } = await validateBrowserSession();
  if (user) {
    const organization = await getOrganizationById(user.organizationId);
    if (!organization) {
      return c.json({ message: "Organization not found" }, 404);
    }

    if (!organization.active) {
      return c.json({ message: "Organization is not active yet." }, 403);
    }

    c.set("organization", organization);
    return next();
  }

  // If browser session is invalid, check API session
  const appId = c.req.header("X-APP-ID") || "";
  const apiKey = c.req.header("X-API-KEY") || "";

  if (!appId || !apiKey) {
    return c.json(
      {
        message: "Invalid API credentials",
      },
      401,
    );
  }

  const organization = await validateApiCredentialsSession(appId, apiKey);
  if (!organization) {
    return c.json(
      {
        message: "Invalid API credentials",
      },
      401,
    );
  }
  c.set("organization", organization);
  return next();
});
