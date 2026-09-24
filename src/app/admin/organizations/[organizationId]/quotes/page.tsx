import { OrganizationQuotes } from "@/features/quotes/components";
import { requireSysAdmin } from "@/lib/auth/rsc";

export default async function Page({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;
  await requireSysAdmin();

  return <OrganizationQuotes organizationId={organizationId} />;
}
