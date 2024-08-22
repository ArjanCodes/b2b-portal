import { validateLuciaSession } from "@/lib/auth";
import { searchOrganizations } from "@/lib/crud/organizations";
import { searchUsers } from "@/lib/crud/users";
import { notFound } from "next/navigation";
import { Analytics } from "./analytics";
import { UserImpersonation } from "./impersonation/user-impersonation";

export default async function Page() {
  const { user, session } = await validateLuciaSession();

  if (!user || !session || !user.isSysAdmin) {
    notFound();
  }

  // Fetch organizations and users in parallel
  const [organizations, users] = await Promise.all([
    searchOrganizations({}),
    searchUsers({
      id: { not: user.id },
    }),
  ]);

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl">Admin home</h1>
      </div>
      <Analytics />
      {/* This is a client component so all fetches are done here */}
      <UserImpersonation organizations={organizations} users={users} />
    </main>
  );
}
