import { generateIdFromEntropySize, type Session, type User } from "lucia";
import { cookies } from "next/headers";
import { TimeSpan, createDate, isWithinExpirationDate } from "oslo";
import { alphabet, generateRandomString, sha256 } from "oslo/crypto";
import { decodeHex, encodeHex } from "oslo/encoding";
import { TOTPController, createTOTPKeyURI } from "oslo/otp";
import { cache } from "react";
import { lucia } from "./lucia";
import prisma from "./prisma";

export const validateSession = cache(
  async (): Promise<
    { user: User; session: Session } | { user: null; session: null }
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
          sessionCookie.attributes
        );
      }
      if (!result.session) {
        const sessionCookie = lucia.createBlankSessionCookie();
        cookies().set(
          sessionCookie.name,
          sessionCookie.value,
          sessionCookie.attributes
        );
      }
    } catch {}
    return result;
  }
);

export const generateEmailVerificationCode = async (
  userId: string,
  email: string
): Promise<string> => {
  await prisma.verificationCode.deleteMany({
    where: {
      userId: userId,
    },
  });
  const code = generateRandomString(6, alphabet("0-9"));

  await prisma.verificationCode.create({
    data: {
      userId: userId,
      email,
      code,
      expiresAt: createDate(new TimeSpan(15, "m")),
    },
  });
  return code;
};

export const verifyVerificationCode = async (
  user: User,
  code: string
): Promise<boolean> => {
  const databaseCode = await prisma.verificationCode.findFirst({
    where: {
      userId: user.id,
    },
  });

  if (!databaseCode || databaseCode.code !== code) {
    return false;
  }
  await prisma.verificationCode.delete({
    where: {
      id: databaseCode.id,
    },
  });

  if (!isWithinExpirationDate(databaseCode.expiresAt)) {
    return false;
  }
  if (databaseCode.email !== user.email) {
    return false;
  }
  return true;
};

export async function createPasswordResetToken(
  userId: string
): Promise<string> {
  await prisma.passwordResetToken.deleteMany({
    where: {
      userId: userId,
    },
  });

  const tokenId = generateIdFromEntropySize(25); // 40 character
  const tokenHash = encodeHex(await sha256(new TextEncoder().encode(tokenId)));
  await prisma.passwordResetToken.create({
    data: {
      tokenHash,
      userId,
      expiresAt: createDate(new TimeSpan(2, "h")),
    },
  });

  return tokenId;
}

export async function createTwoFactorCode(user: User): Promise<string> {
  const twoFactorSecret = crypto.getRandomValues(new Uint8Array(20));
  const secret = encodeHex(twoFactorSecret);

  await prisma.user.update({
    where: {
      id: user.id,
    },
    data: {
      twoFactorSecret: secret,
      twoFactorEnabled: true,
      twoFactorVerified: false,
    },
  });

  const uri = createTOTPKeyURI(
    "ArjanCodes Business",
    user.email,
    twoFactorSecret
  );

  return uri;
}

export async function verifyTwoFactorCode(
  user: User,
  otp: string
): Promise<boolean> {
  const result = await prisma.user.findUnique({
    where: {
      id: user.id,
    },
    select: {
      twoFactorSecret: true,
    },
  });

  const validOTP = await new TOTPController().verify(
    otp,
    decodeHex(result?.twoFactorSecret ?? "")
  );
  return validOTP;
}
