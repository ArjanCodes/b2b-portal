import { Prisma } from "@prisma/client";
import prisma from "../prisma";

export const updateSessionById = async (
  id: string,
  data: Prisma.XOR<
    Prisma.SessionUpdateInput,
    Prisma.SessionUncheckedUpdateInput
  >,
) => {
  const session = await prisma.session.update({
    where: { id },
    data,
  });

  return session;
};
