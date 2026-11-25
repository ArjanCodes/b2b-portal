import { createMiddleware } from "hono/factory";
import type { Env } from "@/api/types";
import { getOrganizationById } from "@/features/organizations/db";
import {
  isActiveOrg,
  isTwoFactorPending,
  ORGANIZATION_NOT_ACTIVE_MESSAGE,
  ORGANIZATION_NOT_FOUND_MESSAGE,
  TWO_FACTOR_REQUIRED_MESSAGE,
} from "@/lib/auth/policy";
import {
  getCurrentSession,
  validateApiCredentialsSession,
} from "@/lib/auth/session";

// Unlike safe-action and the RSC gates, the API does not require a verified email; it does require 2FA completion and an active organization.
export const authMiddleware = createMiddleware<Env>(async (c, next) => {
  const authed = await getCurrentSession();
  if (authed) {
    if (isTwoFactorPending(authed.user, authed.session)) {
      return c.json({ message: TWO_FACTOR_REQUIRED_MESSAGE }, 401);
    }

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

  if (!isActiveOrg(organization)) {
    return c.json({ message: ORGANIZATION_NOT_ACTIVE_MESSAGE }, 403);
  }

  c.set("organization", organization);
  return next();
});
