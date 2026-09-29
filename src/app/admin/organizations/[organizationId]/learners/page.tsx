import { OrganizationLearners } from "@/features/organizations/components/admin-org-learners";
import { requireSysAdmin } from "@/lib/auth/rsc";

export default async function Page({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;
  await requireSysAdmin();

  return <OrganizationLearners organizationId={organizationId} />;
}
