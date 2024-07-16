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

export const createOrganization = async (
  data: Prisma.OrganizationCreateInput,
) => {
  const organization = await prisma.organization.create({
    data,
  });

  return organization;
};
