import { AdminPage, PageHeader } from "@/components/admin/page";
import { QuotesList } from "@/features/quotes/components";
import { requireSysAdmin } from "@/lib/auth/rsc";

export default async function Page(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireSysAdmin();
  const { status, organization, page, pageSize } = await props.searchParams;

  return (
    <AdminPage>
      <PageHeader
        title="Quotes"
        description="Stripe quotes across every organization. Open quotes also appear in the Inbox."
      />
      <QuotesList
        pathname="/admin/quotes"
        status={status}
        page={page}
        pageSize={pageSize}
        defaultStatus="open"
        organizationId={
          typeof organization === "string" ? organization : undefined
        }
        showOrganizationFilter
      />
    </AdminPage>
  );
}
