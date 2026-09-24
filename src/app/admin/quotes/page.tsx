import { QuotesList } from "@/features/quotes/components";
import { requireSysAdmin } from "@/lib/auth/rsc";

export default async function Page(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireSysAdmin();
  const { status, organization } = await props.searchParams;

  return (
    <div className="grid gap-4 p-4 lg:gap-6 lg:p-6">
      <h1 className="text-2xl font-semibold tracking-tight">Quotes</h1>
      <QuotesList
        pathname="/admin/quotes"
        status={status}
        defaultStatus="open"
        organizationId={
          typeof organization === "string" ? organization : undefined
        }
        showOrganizationFilter
      />
    </div>
  );
}
