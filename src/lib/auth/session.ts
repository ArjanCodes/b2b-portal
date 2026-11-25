import type { Organization } from "@prisma/client";
import { ObjectId } from "bson";
import { cookies } from "next/headers";
import { cache } from "react";
import { getOrganizationByAppId } from "@/features/organizations/db";
import type { Session, User } from "@/lib/auth/core";
import type { RegisteredDatabaseSessionAttributes } from "@/lib/auth/index";
import { auth } from "@/lib/authenticator";
import { logger } from "@/lib/helpers/logger";
import { verifyApiKey } from "./api-key";

export type AuthedSession = { user: User; session: Session };

export async function setSessionCookie(sessionId: string) {
  const sessionCookie = auth.createSessionCookie(sessionId);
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
  const session = await auth.createSession(userId, attributes, {
    sessionId: new ObjectId().toString(),
  });
  await auth.updateLastActive(userId);
  await setSessionCookie(session.id);
  return session;
}

export const getCurrentSession = cache(
  async (): Promise<AuthedSession | null> => {
    const sessionId =
      (await cookies()).get(auth.sessionCookieName)?.value ?? null;
    if (!sessionId) {
      return null;
    }

    const result = await auth.validateSession(sessionId);
    // Next.js throws if cookies().set() runs during a Server Component render.
    try {
      if (result.session?.fresh) {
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

  if (!dbOrganization?.apiKey) {
    return null;
  }

  const validApiKey = await verifyApiKey(dbOrganization.apiKey, apiKey);

  if (!validApiKey) {
    return null;
  }

  return dbOrganization;
}
