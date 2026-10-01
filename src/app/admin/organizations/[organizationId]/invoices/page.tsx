import { OrganizationInvoices } from "@/features/billing/components/organization-invoices";
import { requireSysAdmin } from "@/lib/auth/rsc";

export default async function Page(props: {
  params: Promise<{ organizationId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireSysAdmin();
  const [{ organizationId }, { status, page, pageSize }] = await Promise.all([
    props.params,
    props.searchParams,
  ]);

  return (
    <OrganizationInvoices
      organizationId={organizationId}
      status={status}
      page={page}
      pageSize={pageSize}
    />
  );
}
