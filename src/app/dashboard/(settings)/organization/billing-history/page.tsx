import { PageHeader } from "@/components/dashboard/page-section";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { InvoicesTable } from "@/features/billing/components/billing-history";
import { toInvoiceView } from "@/features/billing/core";
import { getInvoicesByCustomerId } from "@/features/billing/stripe";
import { requireOrganization } from "@/lib/auth/rsc";

const Page = async () => {
  const { organization } = await requireOrganization();

  const invoices = organization.stripeCustomerId
    ? (await getInvoicesByCustomerId(organization.stripeCustomerId)).data.map(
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
        description="Here you can find all the orders you have made. You can view the status of each order and either pay or download the invoices."
      />
      <InvoicesTable data={invoices} />
    </main>
  );
};

export default Page;
