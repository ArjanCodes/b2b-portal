import { type User as AuthenticatorUser } from "@/lib/auth/core";
import { TimeSpan, createDate, isWithinExpirationDate } from "oslo";
import { alphabet, generateRandomString } from "oslo/crypto";
import {
  createEmailVerificationCode,
  deleteEmailVerificationCodeById,
  deleteEmailVerificationCodesByUserId,
  findEmailVerificationCodeByUserId,
} from "../crud/email-verification-codes";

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
  user: AuthenticatorUser,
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
