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

export const updateUserById = async (
  id: string,
  data: Prisma.XOR<Prisma.UserUpdateInput, Prisma.UserUncheckedUpdateInput>,
) => {
  const user = await prisma.user.update({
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
  const users = await prisma.user.findMany({
    where,
    select: options?.select,
    take: options?.take,
    skip: options?.skip,
    orderBy: options?.orderBy,
  });

  return users;
};

export const deleteUserById = async (id: string) => {
  const user = await prisma.user.delete({
    where: {
      id,
    },
  });

  return user;
};
