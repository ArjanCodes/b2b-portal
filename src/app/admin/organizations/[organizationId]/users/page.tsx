import { OrganizationUsers } from "@/features/organizations/components/admin-org-users";
import { requireSysAdmin } from "@/lib/auth/rsc";

export default async function Page({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;
  await requireSysAdmin();

  return <OrganizationUsers organizationId={organizationId} />;
}
