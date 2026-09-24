import { OrganizationOverview } from "@/features/organizations/components/admin-organization-overview";
import { requireSysAdmin } from "@/lib/auth/rsc";

export default async function Page({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;
  await requireSysAdmin();

  return <OrganizationOverview organizationId={organizationId} />;
}
