import { decodeHex } from "@oslojs/encoding";
import { createTOTPKeyURI } from "@oslojs/otp";
import type { OnboardingTour } from "@prisma/client";
import { environment } from "@/config";
import { Authenticator, DatabaseAdapter } from "./auth";
import db from "./db";

const adapter = new DatabaseAdapter(db.session, db.user);

export const auth = new Authenticator(adapter, {
  sessionCookie: {
    attributes: {
      secure: environment !== "development",
    },
  },
  getSessionAttributes: (attributes) => {
    return {
      // attributes has the type of DatabaseSessionAttributes
      twoFactorVerified: attributes.twoFactorVerified,
      impersonatedBy: attributes.impersonatedBy,
    };
  },
  getUserAttributes: (attributes) => {
    const twoFactorUri = attributes.twoFactorSecret
      ? createTOTPKeyURI(
          "ArjanCodes-Business",
          attributes.email,
          decodeHex(attributes.twoFactorSecret),
          30,
          6,
        )
      : null;

    return {
      // attributes has the type of DatabaseUserAttributes
      name: attributes.name,
      email: attributes.email,
      emailVerified: attributes.emailVerified,
      twoFactorEnabled: attributes.twoFactorEnabled,
      organizationId: attributes.organizationId,
      appId: attributes.appId,
      apiKey: attributes?.apiKey,
      isSysAdmin: attributes?.isSysAdmin,
      twoFactorUri,
      completedOnboardingTours: attributes.completedOnboardingTours,
      isOnboardingEnabled: attributes.isOnboardingEnabled,
    };
  },
});

declare module "@/lib/auth" {
  interface Register {
    Authenticator: typeof auth;
    DatabaseUserAttributes: DatabaseUserAttributes;
    DatabaseSessionAttributes: DatabaseSessionAttributes;
  }
}

interface DatabaseUserAttributes {
  // User
  name: string;
  email: string;
  emailVerified: boolean;
  // Two-Factor Authentication
  twoFactorEnabled: boolean;
  twoFactorSecret: string;
  // Organization
  organizationId: string;
  // API Key
  appId: string;
  apiKey?: string;
  // Sys admin
  isSysAdmin?: boolean;
  // Onboarding
  completedOnboardingTours: OnboardingTour[];
  isOnboardingEnabled: boolean;
}

interface DatabaseSessionAttributes {
  // Two-Factor Authentication
  twoFactorVerified?: boolean;
  // Impersonation
  impersonatedBy?: string;
}
