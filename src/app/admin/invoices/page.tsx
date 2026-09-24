import { InvoicesList } from "@/features/billing/components/invoices-list";
import { requireSysAdmin } from "@/lib/auth/rsc";

export default async function Page(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireSysAdmin();
  const { status, organization } = await props.searchParams;

  return (
    <div className="grid gap-4 p-4 lg:gap-6 lg:p-6">
      <h1 className="text-2xl font-semibold tracking-tight">Invoices</h1>
      <InvoicesList
        pathname="/admin/invoices"
        status={status}
        defaultStatus="draft"
        organizationId={
          typeof organization === "string" ? organization : undefined
        }
        showOrganizationFilter
      />
    </div>
  );
}
