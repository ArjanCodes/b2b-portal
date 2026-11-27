import { AdminPage } from "@/components/admin/page";
import { PageHeader } from "@/components/ui/page-header";
import { CreateOrganization } from "@/features/organizations/components/admin-create-organization";
import { OrganizationsDataTable } from "@/features/organizations/components/admin-organizations-table";
import { toOrganizationDirectoryRow } from "@/features/organizations/core";
import { getOrganizationsDirectory } from "@/features/organizations/db";
import { requireSysAdmin } from "@/lib/auth/rsc";

export default async function Page() {
  await requireSysAdmin();

  const organizations = await getOrganizationsDirectory();

  return (
    <AdminPage>
      <PageHeader
        title="Organizations"
        description="Every customer, reviewed or not. Pending ones also appear in the Inbox."
        action={<CreateOrganization />}
      />
      <OrganizationsDataTable
        data={organizations.map(toOrganizationDirectoryRow)}
      />
    </AdminPage>
  );
}
