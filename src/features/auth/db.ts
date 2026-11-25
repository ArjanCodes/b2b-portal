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

// Emails are stored lowercase; normalize here too so lookups stay
// case-insensitive even for callers that bypass the input schemas.
export const getUserByEmail = async (email: string) => {
  const user = await db.user.findUnique({
    where: {
      email: email.toLowerCase(),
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

export const getUserNamesByIds = async (ids: string[]) => {
  if (ids.length === 0) return new Map<string, string>();

  const users = await db.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true },
  });

  return new Map(users.map((user) => [user.id, user.name]));
};

export const getUsers = async () => {
  return db.user.findMany();
};

/** An organization's users, oldest first (the first admin is the org owner). */
export const getUsersByOrganization = async (organizationId: string) => {
  return db.user.findMany({
    where: { organizationId },
    orderBy: { createdAt: "asc" },
  });
};

export const countUsersByOrganization = async (organizationId: string) => {
  return db.user.count({
    where: { organizationId },
  });
};

export const hasSysAdminUsers = async (organizationId: string) => {
  const count = await db.user.count({
    where: { organizationId, isSysAdmin: true },
  });

  return count > 0;
};

export const deleteUserWithSessions = async (id: string) => {
  await db.session.deleteMany({ where: { userId: id } });

  return db.user.delete({ where: { id } });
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

export const createTwoFactorAttempt = async (userId: string) =>
  db.twoFactorAttempt.create({ data: { userId } });

export const countTwoFactorAttemptsSince = async (
  userId: string,
  since: Date,
) =>
  db.twoFactorAttempt.count({ where: { userId, attemptedAt: { gte: since } } });

export const deleteTwoFactorAttempt = async (id: string) => {
  await db.twoFactorAttempt.deleteMany({ where: { id } });
};

export const deleteTwoFactorAttemptsBefore = async (
  userId: string,
  before: Date,
) => {
  await db.twoFactorAttempt.deleteMany({
    where: { userId, attemptedAt: { lt: before } },
  });
};

export const deleteTwoFactorAttemptsByUserId = async (userId: string) => {
  await db.twoFactorAttempt.deleteMany({ where: { userId } });
};
