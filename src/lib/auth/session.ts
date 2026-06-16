import type { Organization } from "@prisma/client";
import { ObjectId } from "bson";
import { cookies } from "next/headers";
import { cache } from "react";
import { getOrganizationByAppId } from "@/features/organizations/db";
import type { Session, User } from "@/lib/auth/core";
import { auth } from "@/lib/authenticator";
import { logger } from "@/lib/helpers/logger";
import { verifyApiKey } from "./api-key";

/**
 * The authenticated identity for a browser request. `user` and `session` are
 * present or absent together — there is no shape where one is set and the other
 * is null — so a single `AuthedSession | null` replaces the old union that
 * typed them as independently nullable.
 */
export type AuthedSession = { user: User; session: Session };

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

/**
 * Authenticates the browser request: reads the session cookie, validates it,
 * and rotates/clears the cookie as needed. Returns just the identity — loading
 * the organization is a separate concern handled by the RSC `require*` helpers
 * (see `auth/rsc`) or by callers that fetch it explicitly. `cache()`-wrapped so
 * the layout, page, and header on one request share a single resolution.
 */
export const getCurrentSession = cache(
  async (): Promise<AuthedSession | null> => {
    const sessionId =
      (await cookies()).get(auth.sessionCookieName)?.value ?? null;
    if (!sessionId) {
      return null;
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
      return null;
    }

    return { user: result.user, session: result.session };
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
