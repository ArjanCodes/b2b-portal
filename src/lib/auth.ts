import { hash, verify } from "@node-rs/argon2";
import { Invitation, Organization } from "@prisma/client";
import {
  generateIdFromEntropySize,
  type Session as LuciaSession,
  type User as LuciaUser,
} from "lucia";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { TimeSpan, createDate, isWithinExpirationDate } from "oslo";
import { alphabet, generateRandomString, sha256 } from "oslo/crypto";
import { decodeHex, encodeHex } from "oslo/encoding";
import { TOTPController, createTOTPKeyURI } from "oslo/otp";
import { cache } from "react";
import {
  createEmailVerificationCode,
  deleteEmailVerificationCodeById,
  deleteEmailVerificationCodesByUserId,
  findEmailVerificationCodeByUserId,
} from "./crud/email-verification-codes";
import {
  createInvitation,
  deleteInvitationById,
  getInvitationByEmail,
  getInvitationById,
} from "./crud/invitations";
import {
  getOrganizationByAppId,
  getOrganizationById,
  updateOrganizationById,
} from "./crud/organizations";
import {
  createPasswordResetToken,
  deletePasswordResetTokensByUserId,
} from "./crud/password-reset-tokens";
import { getUserById, updateUserById } from "./crud/users";
import { logger } from "./logger";
import { lucia } from "./lucia";

export const validateLuciaSession = cache(
  async (): Promise<
    { user: LuciaUser; session: LuciaSession } | { user: null; session: null }
  > => {
    const sessionId = cookies().get(lucia.sessionCookieName)?.value ?? null;
    if (!sessionId) {
      return {
        user: null,
        session: null,
      };
    }

    const result = await lucia.validateSession(sessionId);
    // next.js throws when you attempt to set cookie when rendering page
    try {
      if (result.session && result.session.fresh) {
        const sessionCookie = lucia.createSessionCookie(result.session.id);
        cookies().set(
          sessionCookie.name,
          sessionCookie.value,
          sessionCookie.attributes,
        );
      }
      if (!result.session) {
        const sessionCookie = lucia.createBlankSessionCookie();
        cookies().set(
          sessionCookie.name,
          sessionCookie.value,
          sessionCookie.attributes,
        );
      }
    } catch {}
    return result;
  },
);

export async function validateApiSession(
  appId: string,
  apiKey: string,
): Promise<{ organization: Organization } | { organization: null }> {
  const dbOrganization = await getOrganizationByAppId(appId);

  if (!dbOrganization || !dbOrganization.apiKey) {
    return { organization: null };
  }

  const validApiKey = await verifyApiKey(dbOrganization.apiKey!, apiKey);

  if (!validApiKey) {
    return { organization: null };
  }

  return { organization: dbOrganization };
}

export async function validateSession(request: NextRequest) {
  // Check Lucia session
  const { user } = await validateLuciaSession();
  if (user) {
    const organization = await getOrganizationById(user.organizationId);

    return organization || null;
  }

  // If Lucia session is invalid, check API session
  const appId = request.headers.get("X-APP-ID") || "";
  const apiKey = request.headers.get("X-API-KEY") || "";
  const { organization } = await validateApiSession(appId, apiKey);
  return organization || null;
}

export const generateEmailVerificationCode = async (
  userId: string,
  email: string,
): Promise<string> => {
  await deleteEmailVerificationCodesByUserId(userId);
  const code = generateRandomString(6, alphabet("0-9"));

  await createEmailVerificationCode({
    userId,
    email,
    code,
    expiresAt: createDate(new TimeSpan(15, "m")),
  });
  return code;
};

export const verifyEmailVerificationCode = async (
  user: LuciaUser,
  code: string,
): Promise<boolean> => {
  const databaseCode = await findEmailVerificationCodeByUserId(user.id);

  if (!databaseCode || databaseCode.code !== code) {
    return false;
  }
  await deleteEmailVerificationCodeById(databaseCode.id);

  if (!isWithinExpirationDate(databaseCode.expiresAt)) {
    return false;
  }
  if (databaseCode.email !== user.email) {
    return false;
  }
  return true;
};

export async function generatePasswordResetToken(
  userId: string,
): Promise<string> {
  await deletePasswordResetTokensByUserId(userId);

  const tokenId = generateIdFromEntropySize(25); // 40 character
  const tokenHash = encodeHex(await sha256(new TextEncoder().encode(tokenId)));

  await createPasswordResetToken({
    tokenHash,
    userId,
    expiresAt: createDate(new TimeSpan(2, "h")),
  });

  return tokenId;
}

export async function createTwoFactorCode(user: LuciaUser): Promise<string> {
  const twoFactorSecret = crypto.getRandomValues(new Uint8Array(20));
  const secret = encodeHex(twoFactorSecret);

  await updateUserById(user.id, {
    twoFactorSecret: secret,
  });

  const uri = createTOTPKeyURI(
    "ArjanCodes-Business",
    user.email,
    twoFactorSecret,
  );

  return uri;
}

export async function verifyTwoFactorCode(
  user: LuciaUser,
  otp: string,
): Promise<boolean> {
  const result = await getUserById(user.id, {
    select: {
      twoFactorSecret: true,
    },
  });

  const validOTP = await new TOTPController().verify(
    otp,
    decodeHex(result?.twoFactorSecret ?? ""),
  );
  return validOTP;
}

export async function hashPassword(password: string): Promise<string> {
  return await hash(password, {
    memoryCost: 19456,
    timeCost: 2,
    outputLen: 32,
    parallelism: 1,
  });
}

export async function verifyPassword(
  dbPassword: string,
  password: string,
): Promise<boolean> {
  return await verify(dbPassword, password, {
    memoryCost: 19456,
    timeCost: 2,
    outputLen: 32,
    parallelism: 1,
  });
}

export async function generateApiKey(organizationId: string): Promise<string> {
  logger.info(`Generating API key for organization ${organizationId}`);
  // Generate a random API key
  const apiKey = generateRandomString(64, alphabet("a-z", "A-Z", "0-9"));
  // Hash the API key
  const apiKeyHash = await hash(apiKey, {
    memoryCost: 65536,
    timeCost: 3,
    outputLen: 32,
    parallelism: 1,
  });

  logger.info(`Generated API key for user ${organizationId}`);
  // Save the API key to the user
  await updateOrganizationById(organizationId, {
    apiKey: apiKeyHash,
  });

  return apiKey;
}

export async function verifyApiKey(
  dbApiKey: string,
  apiKey: string,
): Promise<boolean> {
  const validApiKey = await verify(dbApiKey, apiKey, {
    memoryCost: 65536,
    timeCost: 3,
    outputLen: 32,
    parallelism: 1,
  });

  return validApiKey;
}

export const generateInvitation = async ({
  name,
  email,
  role,
  organizationId,
}: {
  name: string;
  email: string;
  role: "ADMIN" | "USER";
  organizationId: string;
}): Promise<Invitation> => {
  const existingInvitation = await getInvitationByEmail({
    email,
    organizationId,
  });

  if (
    existingInvitation &&
    isWithinExpirationDate(existingInvitation.expiresAt)
  ) {
    return existingInvitation;
  } else if (existingInvitation) {
    await deleteInvitationById(existingInvitation.id);
  }

  const code = generateRandomString(6, alphabet("0-9"));

  const invitation = await createInvitation({
    name,
    email,
    organizationId,
    code,
    role,
    status: "PENDING",
    expiresAt: createDate(new TimeSpan(7, "d")),
  });
  return invitation;
};

export const verifyInvitationCode = async (
  invitationId: string,
  code: string,
): Promise<boolean> => {
  const invitation = await getInvitationById(invitationId);

  if (!invitation || invitation.code !== code) {
    return false;
  }

  if (!isWithinExpirationDate(invitation.expiresAt)) {
    return false;
  }

  return true;
};
