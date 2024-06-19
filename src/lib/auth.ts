import { cookies } from "next/headers";
import { cache } from "react";

import type { Session, User } from "lucia";
import { TimeSpan, createDate, isWithinExpirationDate } from "oslo";
import { alphabet, generateRandomString } from "oslo/crypto";
import { lucia } from "./lucia";
import prisma from "./prisma";

export const validateRequest = cache(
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
  user_id: string,
  email: string
): Promise<string> => {
  await prisma.verificationCode.deleteMany({
    where: {
      user_id: user_id,
    },
  });
  const code = generateRandomString(6, alphabet("0-9"));

  await prisma.verificationCode.create({
    data: {
      user_id: user_id,
      email,
      code,
      expires_at: createDate(new TimeSpan(15, "m")),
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
      user_id: user.id,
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

  if (!isWithinExpirationDate(databaseCode.expires_at)) {
    return false;
  }
  if (databaseCode.email !== user.email) {
    return false;
  }
  return true;
};
