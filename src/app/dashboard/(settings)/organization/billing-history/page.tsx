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
import { validateBrowserSession } from "@/lib/auth/session";
import { getOrganizationById } from "@/lib/crud/organizations";
import stripe from "@/lib/stripe";
import { notFound, redirect } from "next/navigation";
import { InvoicesTable } from "./table";

type Props = {};

const Page = async (props: Props) => {
  const { user } = await validateBrowserSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  const organization = await getOrganizationById(user.organizationId);

  if (!organization) {
    notFound();
  }

  const invoices = await stripe.invoices.list({
    customer: organization.stripeCustomerId!,
  });

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/dashboard">Home</BreadcrumbLink>
            </BreadcrumbItem>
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
      <Card>
        <CardHeader>
          <CardTitle>Billing history</CardTitle>
          <CardDescription>
            Here you can find all the orders you have made. You can view the
            status of each order and either pay or download the invoices.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <InvoicesTable data={invoices.data} />
        </CardContent>
      </Card>
    </main>
  );
};

export default Page;
