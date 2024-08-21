import { validateLuciaSession } from "@/lib/auth";
import { getOrganizationById } from "@/lib/crud/organizations";
import { notFound } from "next/navigation";
import { OrganizationDetails } from "./details";
import { OrganizationSeats } from "./seats";
import { OrganizationUsers } from "./users";

export default async function Page({ params }: { params: { orgId: string } }) {
  const { user, session } = await validateLuciaSession();

  if (!user || !session || !user.isSysAdmin) {
    notFound();
  }

  const organization = await getOrganizationById(params.orgId);

  if (!organization) {
    notFound();
  }

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl">
          Organization: {organization.name}
        </h1>
      </div>

      <div className="grid gap-6">
        <OrganizationDetails organizationId={organization.id} />
        <OrganizationUsers organizationId={organization.id} />
        <OrganizationSeats organizationId={organization.id} />
      </div>
    </main>
  );
}
