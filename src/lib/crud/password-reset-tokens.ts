import { Prisma } from "@prisma/client";
import prisma from "../prisma";

export const createPasswordResetToken = async (
  data: Prisma.PasswordResetTokenCreateInput,
) => {
  const passwordResetToken = await prisma.passwordResetToken.create({
    data,
  });

  return passwordResetToken;
};

export const findPasswordResetToken = async (
  where: Prisma.PasswordResetTokenWhereUniqueInput,
) => {
  const passwordResetToken = await prisma.passwordResetToken.findFirst({
    where,
  });

  return passwordResetToken;
};

export const deletePasswordResetToken = async (
  where: Prisma.PasswordResetTokenWhereUniqueInput,
) => {
  await prisma.passwordResetToken.delete({
    where,
  });
};

export const deletePasswordResetTokensByUserId = async (userId: string) => {
  await prisma.passwordResetToken.deleteMany({
    where: {
      userId,
    },
  });
};
