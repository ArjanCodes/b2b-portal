import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { PageHeader } from "@/components/ui/page-header";
import { InvoicesTable } from "@/features/billing/components/billing-history";
import { toInvoiceView } from "@/features/billing/core";
import { listInvoices } from "@/features/billing/stripe";
import { requireOrganization } from "@/lib/auth/rsc";

const Page = async () => {
  const { organization } = await requireOrganization();

  const invoices = organization.stripeCustomerId
    ? (await listInvoices({ customerId: organization.stripeCustomerId })).map(
        toInvoiceView,
      )
    : [];

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>Settings</BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink href="/dashboard/organization">
                Organization
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbPage>Billing history</BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <PageHeader
        title="Billing history"
        description="View your orders and pay or download invoices."
      />
      <InvoicesTable data={invoices} />
    </main>
  );
};

export default Page;
