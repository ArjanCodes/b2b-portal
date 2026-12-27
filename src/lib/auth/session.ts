import type { Organization } from "@prisma/client";
import { cookies } from "next/headers";
import { cache } from "react";
import { getOrganizationByAppId } from "@/features/organizations/db";
import type { Session, User } from "@/lib/auth/core";
import type { RegisteredDatabaseSessionAttributes } from "@/lib/auth/index";
import { auth } from "@/lib/authenticator";
import { logger } from "@/lib/helpers/logger";
import { verifyApiKey } from "./api-key";

export type AuthedSession = { user: User; session: Session };

export async function setSessionCookie(token: string) {
  const sessionCookie = auth.createSessionCookie(token);
  (await cookies()).set(
    sessionCookie.name,
    sessionCookie.value,
    sessionCookie.attributes,
  );
}

export async function clearSessionCookie() {
  const sessionCookie = auth.createBlankSessionCookie();
  (await cookies()).set(
    sessionCookie.name,
    sessionCookie.value,
    sessionCookie.attributes,
  );
}

export async function startSession(
  userId: string,
  attributes: RegisteredDatabaseSessionAttributes = {},
) {
  const { session, token } = await auth.createSession(userId, attributes);
  await auth.updateLastActive(userId);
  await setSessionCookie(token);
  return session;
}

export const getCurrentSession = cache(
  async (): Promise<AuthedSession | null> => {
    const token = (await cookies()).get(auth.sessionCookieName)?.value ?? null;
    if (!token) {
      return null;
    }

    const result = await auth.validateSession(token);
    // Next.js throws if cookies().set() runs during a Server Component render.
    try {
      if (result.session?.fresh) {
        await setSessionCookie(token);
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

  if (!dbOrganization?.apiKey) {
    return null;
  }

  const validApiKey = await verifyApiKey(dbOrganization.apiKey, apiKey);

  if (!validApiKey) {
    return null;
  }

  return dbOrganization;
}
