import type { Prisma } from "@prisma/client";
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

export const createUser = async (
  data: Prisma.XOR<Prisma.UserCreateInput, Prisma.UserUncheckedCreateInput>,
) => {
  const user = await db.user.create({
    data,
  });

  return user;
};

export const getUserById = async (
  id: string,
  options?: {
    select?: Prisma.UserSelect;
  },
) => {
  const user = await db.user.findUnique({
    where: {
      id,
    },
    select: options?.select,
  });

  return user;
};

export const getUserByEmail = async (email: string) => {
  const user = await db.user.findUnique({
    where: {
      email,
    },
  });

  return user;
};

export const updateUserById = async (
  id: string,
  data: Prisma.XOR<Prisma.UserUpdateInput, Prisma.UserUncheckedUpdateInput>,
) => {
  const user = await db.user.update({
    where: { id },
    data,
  });

  return user;
};

export const searchUsers = async (
  where: Prisma.UserWhereInput,
  options?: {
    select?: Prisma.UserSelect;
    take?: Prisma.UserCountArgs["take"];
    skip?: Prisma.UserCountArgs["skip"];
    orderBy?: Prisma.UserCountArgs["orderBy"];
  },
) => {
  const users = await db.user.findMany({
    where,
    ...options,
  });

  return users;
};

export const deleteUserById = async (id: string) => {
  const user = await db.user.delete({
    where: {
      id,
    },
  });

  return user;
};

export const updateSessionById = async (
  id: string,
  data: Prisma.XOR<
    Prisma.SessionUpdateInput,
    Prisma.SessionUncheckedUpdateInput
  >,
) => {
  const session = await db.session.update({
    where: { id },
    data,
  });

  return session;
};
