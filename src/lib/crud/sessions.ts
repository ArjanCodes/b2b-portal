import { Prisma } from "@prisma/client";
import db from "../db";

export const updateSessionById = async (
  id: string,
  data: Prisma.XOR<
    Prisma.SessionUpdateInput,
    Prisma.SessionUncheckedUpdateInput
  >,
) => {
  const session = await db.session.update({
    where: { id },
    data,
  });

  return session;
};
