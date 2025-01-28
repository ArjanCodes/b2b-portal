import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { validateBrowserSession } from "@/lib/auth/session";
import { searchOrganizations } from "@/lib/crud/organizations";
import { searchUsers } from "@/lib/crud/users";
import { notFound } from "next/navigation";
import { Analytics } from "./analytics";
import { ImpersonationForm } from "./impersonation/form";

export default async function Page() {
  const { user, session } = await validateBrowserSession();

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
      <div>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/admin">Admin</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbPage>Home</BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <Analytics />
      {/* This is a client component so all fetches are done here */}
      <ImpersonationForm organizations={organizations} users={users} />
    </main>
  );
}
