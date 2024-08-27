import { Prisma } from "@prisma/client";
import db from "../db";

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
  const emailVerificationCodes = await prisma.emailVerificationCode.findMany({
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
