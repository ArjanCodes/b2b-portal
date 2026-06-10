import { createMiddleware } from "hono/factory";
import type { Env } from "@/api/types";
import { getOrganizationById } from "@/features/organizations/db";
import {
  validateApiCredentialsSession,
  validateBrowserSession,
} from "@/lib/auth/session";

export const authMiddleware = createMiddleware<Env>(async (c, next) => {
  const { user } = await validateBrowserSession();
  if (user) {
    const organization = await getOrganizationById(user.organizationId);
    if (!organization) {
      return c.json({ message: "Organization not found" }, 404);
    }

    if (!organization.active) {
      return c.json(
        {
          message:
            "Your organization is not active yet. Please wait for your account to be approved to take this action.",
        },
        403,
      );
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
