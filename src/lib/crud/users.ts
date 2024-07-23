import { Prisma } from "@prisma/client";
import prisma from "../prisma";

export const createUser = async (
  data: Prisma.XOR<Prisma.UserCreateInput, Prisma.UserUncheckedCreateInput>,
) => {
  const user = await prisma.user.create({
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
  const user = await prisma.user.findUnique({
    where: {
      id,
    },
    select: options?.select,
  });

  return user;
};

export const getUserByEmail = async (email: string) => {
  const user = await prisma.user.findUnique({
    where: {
      email,
    },
  });

  return user;
};

export const getUserByAppId = async (appId: string) => {
  const user = await prisma.user.findUnique({
    where: {
      appId,
    },
  });

  return user;
};

export const updateUserById = async (
  id: string,
  data: Prisma.UserUpdateInput,
) => {
  const user = await prisma.user.update({
    where: { id },
    data,
  });

  return user;
};
