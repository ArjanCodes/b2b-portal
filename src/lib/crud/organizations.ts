import { Prisma } from "@prisma/client";
import db from "../db";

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
