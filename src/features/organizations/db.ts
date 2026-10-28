import type { OrganizationStatus, Prisma } from "@prisma/client";
import { cache } from "react";
import db from "@/lib/db";

export const getOrganizationById = cache(async (id: string) => {
  const organization = await db.organization.findUnique({
    where: {
      id,
    },
  });

  return organization;
});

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

export const getOrganizationsByStripeCustomerIds = async (
  stripeCustomerIds: string[],
) => {
  return db.organization.findMany({
    where: { stripeCustomerId: { in: stripeCustomerIds } },
  });
};

export const getOrganizationsByStripeCustomerIdMap = async (
  stripeCustomerIds: string[],
) => {
  const ids = [...new Set(stripeCustomerIds)];
  const organizations = ids.length
    ? await getOrganizationsByStripeCustomerIds(ids)
    : [];

  return new Map(
    organizations.flatMap((organization) =>
      organization.stripeCustomerId
        ? [[organization.stripeCustomerId, organization] as const]
        : [],
    ),
  );
};

export const getOrganizationOptions = async () => {
  return db.organization.findMany({
    select: { id: true, name: true, currency: true, discountPercentage: true },
    orderBy: { name: "asc" },
  });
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

export const getOrganizations = async () => {
  return db.organization.findMany();
};

export const getOrganizationsDirectory = async () => {
  return db.organization.findMany({
    include: {
      users: { select: { email: true, role: true, lastActive: true } },
      _count: { select: { seats: true } },
    },
  });
};

export const hasSysAdminUsers = async (organizationId: string) => {
  const count = await db.user.count({
    where: { organizationId, isSysAdmin: true },
  });

  return count > 0;
};

export const getOrganizationsByStatus = async (status: OrganizationStatus) => {
  return db.organization.findMany({
    where: { status },
    include: {
      users: {
        where: { role: "ADMIN" },
        select: { email: true },
      },
    },
  });
};

export const deleteOrganization = async (id: string) => {
  const organization = await db.organization.delete({
    where: {
      id,
    },
  });

  return organization;
};

export const getInvitationByCode = async (code: string) => {
  return db.invitation.findUnique({
    where: {
      code,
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

export const getInvitationsByOrganization = async (organizationId: string) => {
  return db.invitation.findMany({
    where: { organizationId },
  });
};

/** Invitations that have not been accepted yet (pending or expired). */
export const getUnacceptedInvitationsByOrganization = async (
  organizationId: string,
) => {
  return db.invitation.findMany({
    where: {
      organizationId,
      status: { not: "ACCEPTED" },
    },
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

export const getInvitationById = async (id: string) => {
  return db.invitation.findUnique({
    where: {
      id,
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
