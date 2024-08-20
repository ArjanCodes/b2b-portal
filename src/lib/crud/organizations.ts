import { Prisma } from "@prisma/client";
import prisma from "../prisma";

export const getOrganizationById = async (id: string) => {
  const organization = await prisma.organization.findUnique({
    where: {
      id,
    },
  });

  return organization;
};

export const getOrganizationByAppId = async (appId: string) => {
  const organization = await prisma.organization.findUnique({
    where: {
      appId,
    },
  });

  return organization;
};

export const createOrganization = async (
  data: Prisma.OrganizationCreateInput,
) => {
  const organization = await prisma.organization.create({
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
  const organization = await prisma.organization.update({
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
  const organizations = await prisma.organization.findMany(query);

  return organizations;
};

export const deleteOrganization = async (id: string) => {
  const organization = await prisma.organization.delete({
    where: {
      id,
    },
  });

  return organization;
};
