import { Prisma } from "@prisma/client";
import db from "../db";

export const getInvitationById = async (id: string) => {
  return db.invitation.findUnique({
    where: {
      id,
    },
  });
};

export const getInvitationByCode = async (code: string) => {
  return db.invitation.findUnique({
    where: {
      code,
    },
  });
};

export const getInvitationsByOrganizationId = async (
  organizationId: string,
) => {
  return db.invitation.findMany({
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
  return db.invitation.findFirst({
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
  return db.invitation.findMany({
    where,
    select: options?.select,
    take: options?.take,
    skip: options?.skip,
    orderBy: options?.orderBy,
  });
};

export const createInvitation = async (data: Prisma.InvitationCreateInput) => {
  return db.invitation.create({
    data,
  });
};

export const deleteInvitationById = async (id: string) => {
  return db.invitation.delete({
    where: {
      id,
    },
  });
};

export const deleteInvitationByEmail = async (email: string) => {
  return db.invitation.deleteMany({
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
  return db.invitation.update({
    where: {
      id,
    },
    data,
  });
};
