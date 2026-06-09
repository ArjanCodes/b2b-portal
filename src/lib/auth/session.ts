import type { Organization } from "@prisma/client";
import { ObjectId } from "bson";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { cache } from "react";
import {
  getOrganizationByAppId,
  getOrganizationById,
} from "@/features/organizations/db";
import type { Session, User } from "@/lib/auth/core";
import { auth } from "@/lib/authenticator";
import { logger } from "@/lib/helpers/logger";
import { verifyApiKey } from "./api-key";

/**
 * Writes the session cookie for an existing session id.
 */
export async function setSessionCookie(sessionId: string) {
  const sessionCookie = auth.createSessionCookie(sessionId);
  (await cookies()).set(
    sessionCookie.name,
    sessionCookie.value,
    sessionCookie.attributes,
  );
}

/**
 * Clears the session cookie (sign-out / invalidation).
 */
export async function clearSessionCookie() {
  const sessionCookie = auth.createBlankSessionCookie();
  (await cookies()).set(
    sessionCookie.name,
    sessionCookie.value,
    sessionCookie.attributes,
  );
}

/**
 * Creates a fresh session for a user, records activity, and sets the cookie.
 * Returns the created session so callers can inspect attributes (e.g. 2FA state).
 */
export async function startSession(
  userId: string,
  attributes: Record<string, unknown> = {},
) {
  const session = await auth.createSession(userId, attributes, {
    sessionId: new ObjectId().toString(),
  });
  await auth.updateLastActive(userId);
  await setSessionCookie(session.id);
  return session;
}

export const validateBrowserSession = cache(
  async (): Promise<
    | { user: User; session: Session; organization: Organization }
    | { user: null; session: null; organization: null }
  > => {
    const sessionId =
      (await cookies()).get(auth.sessionCookieName)?.value ?? null;
    if (!sessionId) {
      return {
        user: null,
        session: null,
        organization: null,
      };
    }

    const result = await auth.validateSession(sessionId);
    // next.js throws when you attempt to set cookie when rendering page
    try {
      if (result.session && result.session.fresh) {
        await setSessionCookie(result.session.id);
      }
      if (!result.session) {
        await clearSessionCookie();
      }
    } catch {
      logger.warning("Could not set session cookie");
    }

    if (!result.user || !result.session) {
      return {
        user: null,
        session: null,
        organization: null,
      };
    }

    const organization = await getOrganizationById(result.user.organizationId);

    return {
      user: result.user!,
      session: result.session!,
      organization: organization!,
    };
  },
);

export async function validateApiCredentialsSession(
  appId: string,
  apiKey: string,
): Promise<Organization | null> {
  const dbOrganization = await getOrganizationByAppId(appId);

  if (!dbOrganization || !dbOrganization.apiKey) {
    return null;
  }

  const validApiKey = await verifyApiKey(dbOrganization.apiKey!, apiKey);

  if (!validApiKey) {
    return null;
  }

  return dbOrganization;
}

export async function validateSession(request: NextRequest) {
  // Check browser session
  const { user } = await validateBrowserSession();
  if (user) {
    return getOrganizationById(user.organizationId);
  }

  // If browser session is invalid, check API session
  const appId = request.headers.get("X-APP-ID") || "";
  const apiKey = request.headers.get("X-API-KEY") || "";
  return validateApiCredentialsSession(appId, apiKey);
}
