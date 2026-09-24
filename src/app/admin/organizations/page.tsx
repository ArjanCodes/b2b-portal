import { CreateOrganization } from "@/features/organizations/components/admin-create-organization";
import { OrganizationsDataTable } from "@/features/organizations/components/admin-organizations-table";
import { toOrganizationDirectoryRow } from "@/features/organizations/core";
import { getOrganizationsDirectory } from "@/features/organizations/db";
import { requireSysAdmin } from "@/lib/auth/rsc";

export default async function Page() {
  await requireSysAdmin();

  const organizations = await getOrganizationsDirectory();

  return (
    <div className="grid gap-4 p-4 lg:gap-6 lg:p-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Organizations</h1>
        <CreateOrganization />
      </div>
      <OrganizationsDataTable
        data={organizations.map(toOrganizationDirectoryRow)}
      />
    </div>
  );
}
