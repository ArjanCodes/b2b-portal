import { Prisma } from "@prisma/client";
import prisma from "../prisma";

export const createEmailVerificationCode = async (
  data: Prisma.EmailVerificationCodeCreateInput,
) => {
  const emailVerificationCode = await prisma.emailVerificationCode.create({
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
  const emailVerificationCode = await prisma.emailVerificationCode.findFirst({
    where: {
      userId,
    },
  });

  return emailVerificationCode;
};

export const deleteEmailVerificationCodeById = async (id: string) => {
  await prisma.emailVerificationCode.delete({
    where: {
      id,
    },
  });
};

export const deleteEmailVerificationCodesByUserId = async (userId: string) => {
  await prisma.emailVerificationCode.deleteMany({
    where: {
      userId,
    },
  });
};
