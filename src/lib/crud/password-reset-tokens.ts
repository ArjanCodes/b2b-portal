import { Prisma } from "@prisma/client";
import db from "../db";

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
