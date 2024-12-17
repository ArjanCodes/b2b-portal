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
import { redirect } from "next/navigation";
import Stripe from "stripe";
import { UpdateBillingForm } from "./update";

export default async function Page() {
  const { user } = await validateBrowserSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  const organization = await getOrganizationById(user.organizationId);

  if (!organization) {
    redirect("/auth/login");
  }

  const customer = JSON.parse(
    JSON.stringify(
      await stripe.customers.retrieve(organization?.stripeCustomerId || "", {
        expand: ["tax_ids", "address"],
      }),
    ),
  ) as Stripe.Customer | null;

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
            <BreadcrumbPage>Billing</BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      {organization.stripeCustomerId && customer ? (
        <div>
          <Card>
            <CardHeader id="billing-step1">
              <CardTitle>Billing information</CardTitle>
              <CardDescription>
                Manage your organization&apos;s billing information. This will
                be used when generating invoices.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              <UpdateBillingForm customer={customer} />
            </CardContent>
          </Card>
        </div>
      ) : null}
    </main>
  );
}
