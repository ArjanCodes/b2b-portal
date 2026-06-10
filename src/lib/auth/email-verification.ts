import { generateRandomString } from "@oslojs/crypto/random";
import { config } from "@/config";
import {
  createEmailVerificationCode,
  deleteEmailVerificationCodeById,
  deleteEmailVerificationCodesByUserId,
  findEmailVerificationCodeByUserId,
} from "@/features/auth/db";
import {
  createDate,
  isWithinExpirationDate,
  TimeSpan,
} from "@/lib/helpers/date";
import { alphabet } from "@/lib/helpers/random";
import type { User } from "./core";
import { random } from "./crypto";

/**
 * The single source of truth for the email-verification link. The verification
 * page lives at `/auth/email-verification`; building the URL anywhere by hand
 * has dropped the `/auth` prefix before (404s), so every caller must go through
 * here.
 */
export const emailVerificationUrl = (code: string): string =>
  `${config.url}/auth/email-verification?code=${code}`;

export const generateEmailVerificationCode = async (
  userId: string,
  email: string,
): Promise<string> => {
  await deleteEmailVerificationCodesByUserId(userId);

  const code = generateRandomString(random, alphabet("0-9"), 6);

  await createEmailVerificationCode({
    userId,
    email,
    code,
    expiresAt: createDate(new TimeSpan(15, "m")),
  });
  return code;
};

export const verifyEmailVerificationCode = async (
  user: User,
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
