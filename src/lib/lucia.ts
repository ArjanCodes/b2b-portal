import { environment } from "@/config";
import { PrismaAdapter } from "@lucia-auth/adapter-prisma";
import { Lucia } from "lucia";
import { decodeHex } from "oslo/encoding";
import { createTOTPKeyURI } from "oslo/otp";
import prisma from "./prisma";

const adapter = new PrismaAdapter(prisma.session, prisma.user);

export const lucia = new Lucia(adapter, {
  sessionCookie: {
    attributes: {
      secure: environment === "production",
    },
  },
  getSessionAttributes: (attributes) => {
    return {
      // attributes has the type of DatabaseSessionAttributes
      twoFactorVerified: attributes.twoFactorVerified,
    };
  },
  getUserAttributes: (attributes) => {
    const twoFactorUri = attributes.twoFactorSecret
      ? createTOTPKeyURI(
          "ArjanCodes-Business",
          attributes.email,
          decodeHex(attributes.twoFactorSecret),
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
    };
  },
});

declare module "lucia" {
  interface Register {
    Lucia: typeof lucia;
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
}

interface DatabaseSessionAttributes {
  // Two-Factor Authentication
  twoFactorVerified?: boolean;
}
