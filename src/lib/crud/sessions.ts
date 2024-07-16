import { Prisma } from "@prisma/client";
import prisma from "../prisma";

export const updateSessionById = async (
  id: string,
  data: Prisma.SessionUpdateInput,
) => {
  const session = await prisma.session.update({
    where: { id },
    data,
  });

  return session;
};
