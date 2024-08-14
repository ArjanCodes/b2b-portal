import { validateLuciaSession } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { notFound } from "next/navigation";
import { UserImpersonation } from "./user-impersonation";

export default async function Page() {
  const { user, session } = await validateLuciaSession();

  if (!user || !session || !user.isSysAdmin) {
    notFound();
  }

  const organizations = await prisma.organization.findMany();
  const users = await prisma.user.findMany({
    where: {
      id: {
        not: user.id,
      },
    },
  });

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl">System admin</h1>
      </div>

      <div className="grid gap-6">
        <UserImpersonation organizations={organizations} users={users} />
      </div>
    </main>
  );
}
