import { type Session, type User } from "@/lib/auth/core";
import { auth } from "@/lib/authenticator";
import {
  getOrganizationByAppId,
  getOrganizationById,
} from "@/features/organizations/db";
import { Organization } from "@prisma/client";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { cache } from "react";
import { logger } from "@/lib/helpers/logger";
import { verifyApiKey } from "./api-key";

export const validateBrowserSession = cache(
  async (): Promise<
    | { user: User; session: Session; organization: Organization }
    | { user: null; session: null; organization: null }
  > => {
    const sessionId = cookies().get(auth.sessionCookieName)?.value ?? null;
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
        const sessionCookie = auth.createSessionCookie(result.session.id);
        cookies().set(
          sessionCookie.name,
          sessionCookie.value,
          sessionCookie.attributes,
        );
      }
      if (!result.session) {
        const sessionCookie = auth.createBlankSessionCookie();
        cookies().set(
          sessionCookie.name,
          sessionCookie.value,
          sessionCookie.attributes,
        );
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
