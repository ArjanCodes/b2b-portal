import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CustomerQuotesTable } from "@/features/quotes/components/customer-quotes-table";
import { toQuoteView } from "@/features/quotes/core";
import { listQuotes } from "@/features/quotes/stripe";
import { requireOrganization } from "@/lib/auth/rsc";

const Page = async () => {
  const { organization } = await requireOrganization();

  const quotes = organization.stripeCustomerId
    ? (await listQuotes({ customerId: organization.stripeCustomerId })).map(
        toQuoteView,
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
            <BreadcrumbPage>Quotes</BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Quotes</CardTitle>
          <CardDescription>
            Quotes your organization has created. Download a quote as a PDF to
            raise a purchase order.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CustomerQuotesTable quotes={quotes} />
        </CardContent>
      </Card>
    </main>
  );
};

export default Page;
