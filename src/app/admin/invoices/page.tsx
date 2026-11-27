import { AdminPage } from "@/components/admin/page";
import { PageHeader } from "@/components/ui/page-header";
import { InvoicesList } from "@/features/billing/components/invoices-list";
import { requireSysAdmin } from "@/lib/auth/rsc";

export default async function Page(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireSysAdmin();
  const { status, organization, page, pageSize } = await props.searchParams;

  return (
    <AdminPage>
      <PageHeader
        title="Invoices"
        description="Stripe invoices across every organization. Draft invoices also appear in the Inbox."
      />
      <InvoicesList
        pathname="/admin/invoices"
        status={status}
        page={page}
        pageSize={pageSize}
        defaultStatus="draft"
        organizationId={
          typeof organization === "string" ? organization : undefined
        }
        showOrganizationFilter
      />
    </AdminPage>
  );
}
