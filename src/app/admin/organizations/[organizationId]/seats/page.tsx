import { OrganizationSeats } from "@/features/organizations/components/admin-org-seats";
import { requireSysAdmin } from "@/lib/auth/rsc";

export default async function Page({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;
  await requireSysAdmin();

  return <OrganizationSeats organizationId={organizationId} />;
}
