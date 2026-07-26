import { createMiddleware } from "hono/factory";
import type { Env } from "@/api/types";
import { getOrganizationById } from "@/features/organizations/db";
import {
  isActiveOrg,
  ORGANIZATION_NOT_ACTIVE_MESSAGE,
  ORGANIZATION_NOT_FOUND_MESSAGE,
} from "@/lib/auth/policy";
import {
  getCurrentSession,
  validateApiCredentialsSession,
} from "@/lib/auth/session";

export const authMiddleware = createMiddleware<Env>(async (c, next) => {
  const authed = await getCurrentSession();
  if (authed) {
    const organization = await getOrganizationById(authed.user.organizationId);
    if (!organization) {
      return c.json({ message: ORGANIZATION_NOT_FOUND_MESSAGE }, 404);
    }

    if (!isActiveOrg(organization)) {
      return c.json({ message: ORGANIZATION_NOT_ACTIVE_MESSAGE }, 403);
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

  // The org-active rule applies to every surface (see `auth/policy`), so valid
  // API credentials for an unapproved organization are authenticated but not
  // authorized — the same 403 the browser-session branch returns above.
  if (!isActiveOrg(organization)) {
    return c.json({ message: ORGANIZATION_NOT_ACTIVE_MESSAGE }, 403);
  }

  c.set("organization", organization);
  return next();
});
