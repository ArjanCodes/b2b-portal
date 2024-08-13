import { validateLuciaSession } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { notFound } from "next/navigation";
import { UserImpersonation } from "./user-impersonation";

export default async function Page() {
  const { user, session } = await validateLuciaSession();

  if (!user || !session || !user.isSysAdmin) {
    notFound();
  }

  const users = await prisma.user.findMany();

  return (
    <div>
      <UserImpersonation
        users={users.filter((u) => !u.isSysAdmin && u.id !== user.id)}
      />
    </div>
  );
}
