import type { Prisma } from "@prisma/client";
import db from "@/lib/db";

export const getOrganizationById = async (id: string) => {
  const organization = await db.organization.findUnique({
    where: {
      id,
    },
  });

  return organization;
};

export const getOrganizationByAppId = async (appId: string) => {
  const organization = await db.organization.findUnique({
    where: {
      appId,
    },
  });

  return organization;
};

export const getOrganizationByStripeCustomerId = async (
  stripeCustomerId: string,
) => {
  const organization = await db.organization.findFirst({
    where: {
      stripeCustomerId,
    },
  });

  return organization;
};

export const createOrganization = async (
  data: Prisma.OrganizationCreateInput,
) => {
  const organization = await db.organization.create({
    data,
  });

  return organization;
};

export const updateOrganizationById = async (
  id: string,
  data: Prisma.XOR<
    Prisma.OrganizationUpdateInput,
    Prisma.OrganizationUncheckedUpdateInput
  >,
) => {
  const organization = await db.organization.update({
    where: {
      id,
    },
    data,
  });

  return organization;
};

export const searchOrganizations = async (
  query: Prisma.OrganizationFindManyArgs,
) => {
  const organizations = await db.organization.findMany(query);

  return organizations;
};

export const deleteOrganization = async (id: string) => {
  const organization = await db.organization.delete({
    where: {
      id,
    },
  });

  return organization;
};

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
    ...options,
  });
};

export const createInvitation = async (
  data: Prisma.XOR<
    Prisma.InvitationCreateInput,
    Prisma.InvitationUncheckedCreateInput
  >,
) => {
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
