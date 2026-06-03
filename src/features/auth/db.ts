import { Prisma } from "@prisma/client";
import db from "@/lib/db";

export const createEmailVerificationCode = async (
  data: Prisma.EmailVerificationCodeCreateInput,
) => {
  const emailVerificationCode = await db.emailVerificationCode.create({
    data,
  });

  return emailVerificationCode;
};

export const searchEmailVerificationCodes = async (
  where: Prisma.EmailVerificationCodeWhereInput,
) => {
  const emailVerificationCodes = await db.emailVerificationCode.findMany({
    where,
  });

  return emailVerificationCodes;
};

export const findEmailVerificationCodeByUserId = async (userId: string) => {
  const emailVerificationCode = await db.emailVerificationCode.findFirst({
    where: {
      userId,
    },
  });

  return emailVerificationCode;
};

export const deleteEmailVerificationCodeById = async (id: string) => {
  await db.emailVerificationCode.delete({
    where: {
      id,
    },
  });
};

export const deleteEmailVerificationCodesByUserId = async (userId: string) => {
  await db.emailVerificationCode.deleteMany({
    where: {
      userId,
    },
  });
};

export const createPasswordResetToken = async (
  data: Prisma.PasswordResetTokenCreateInput,
) => {
  const passwordResetToken = await db.passwordResetToken.create({
    data,
  });

  return passwordResetToken;
};

export const findPasswordResetToken = async (
  where: Prisma.PasswordResetTokenWhereUniqueInput,
) => {
  const passwordResetToken = await db.passwordResetToken.findFirst({
    where,
  });

  return passwordResetToken;
};

export const deletePasswordResetToken = async (
  where: Prisma.PasswordResetTokenWhereUniqueInput,
) => {
  await db.passwordResetToken.delete({
    where,
  });
};

export const deletePasswordResetTokensByUserId = async (userId: string) => {
  await db.passwordResetToken.deleteMany({
    where: {
      userId,
    },
  });
};
