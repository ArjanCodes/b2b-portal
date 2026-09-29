import { OrganizationDetails } from "@/features/organizations/components/admin-organization-details";
import { requireSysAdmin } from "@/lib/auth/rsc";

export default async function Page({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;
  await requireSysAdmin();

  return <OrganizationDetails organizationId={organizationId} />;
}
