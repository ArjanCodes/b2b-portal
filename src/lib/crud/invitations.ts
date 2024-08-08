import { Prisma } from "@prisma/client";
import prisma from "../prisma";

export const getInvitationById = async (id: string) => {
  return prisma.invitation.findUnique({
    where: {
      id,
    },
  });
};

export const getInvitationByCode = async (code: string) => {
  return prisma.invitation.findUnique({
    where: {
      code,
    },
  });
};

export const getInvitationsByOrganizationId = async (
  organizationId: string,
) => {
  return prisma.invitation.findMany({
    where: {
      organizationId,
    },
  });
};

export const getInvitationByEmail = async ({
  email,
  organizationId,
}: {
  email: string;
  organizationId: string;
}) => {
  return prisma.invitation.findFirst({
    where: {
      email,
      organizationId,
    },
  });
};

export const searchInvitations = async (
  where: Prisma.InvitationWhereInput,
  options?: {
    select?: Prisma.InvitationSelect;
    take?: Prisma.InvitationCountArgs["take"];
    skip?: Prisma.InvitationCountArgs["skip"];
    orderBy?: Prisma.InvitationCountArgs["orderBy"];
  },
) => {
  return prisma.invitation.findMany({
    where,
    select: options?.select,
    take: options?.take,
    skip: options?.skip,
    orderBy: options?.orderBy,
  });
};

export const createInvitation = async (data: Prisma.InvitationCreateInput) => {
  return prisma.invitation.create({
    data,
  });
};

export const deleteInvitationById = async (id: string) => {
  return prisma.invitation.delete({
    where: {
      id,
    },
  });
};

export const deleteInvitationByEmail = async (email: string) => {
  return prisma.invitation.deleteMany({
    where: {
      email,
    },
  });
};

export const updateInvitationById = async (
  id: string,
  data: Prisma.XOR<
    Prisma.InvitationUpdateInput,
    Prisma.InvitationUncheckedUpdateInput
  >,
) => {
  return prisma.invitation.update({
    where: {
      id,
    },
    data,
  });
};
