import prisma from "../prisma";

export const getOrganizationById = async (id: string) => {
  const organization = await prisma.organization.findUnique({
    where: {
      id,
    },
  });

  return organization;
};
