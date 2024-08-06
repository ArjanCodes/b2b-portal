import { Prisma } from "@prisma/client";
import prisma from "../prisma";

export const getInvitationById = async (id: string) => {
  return prisma.invitation.findUnique({
    where: {
      id,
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

export const createInvitation = async (data: {
  organizationId: string;
  email: string;
  name: string;
  role: "ADMIN" | "USER";
}) => {
  const existingInvitation = await prisma.invitation.findFirst({
    where: {
      email: data.email,
      organizationId: data.organizationId,
    },
  });

  if (existingInvitation) {
    return existingInvitation;
  }

  return prisma.invitation.create({
    data: {
      email: data.email,
      name: data.name,
      organizationId: data.organizationId,
      role: data.role || "ADMIN",
      expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7),
    },
  });
};

export const deleteInvitation = async (id: string) => {
  return prisma.invitation.delete({
    where: {
      id,
    },
  });
};
