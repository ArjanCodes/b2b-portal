import { InvoicesList } from "@/features/billing/components/invoices-list";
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
    <InvoicesList
      pathname={`/admin/organizations/${organizationId}/invoices`}
      status={status}
      page={page}
      pageSize={pageSize}
      defaultStatus="all"
      organizationId={organizationId}
    />
  );
}
