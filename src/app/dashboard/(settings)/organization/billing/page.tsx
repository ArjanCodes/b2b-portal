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
import stripe from "@/lib/integrations/stripe";
import { redirect } from "next/navigation";
import { Stripe } from "stripe";
import { Onboarding } from "@/features/billing/components/onboarding";
import { UpdateBillingForm } from "@/features/billing/components/update";

export default async function Page() {
  const { user, organization, session } = await validateBrowserSession();

  if (!user || !session || !organization.stripeCustomerId) {
    redirect("/auth/login");
  }

  if (!user.emailVerified && !session.impersonatedBy)
    redirect("/auth/email-verification");

  const customer = (await stripe.customers.retrieve(
    organization.stripeCustomerId,
    { expand: ["tax_ids"] },
  )) as Stripe.Customer;

  const showOnboarding =
    !session.impersonatedBy &&
    user.isOnboardingEnabled &&
    !(user?.completedOnboardingTours || []).includes("BILLING");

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
            <BreadcrumbPage>Billing</BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <div>
        <Card>
          <CardHeader id="billing-step1">
            <CardTitle>Billing information</CardTitle>
            <CardDescription>
              Manage your organization&apos;s billing information. This will be
              used when generating invoices.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <UpdateBillingForm
              organization={organization}
              taxIdVerificationStatus={
                customer.tax_ids?.data[0]?.verification?.status || null
              }
            />
          </CardContent>
        </Card>
      </div>
      {showOnboarding ? <Onboarding /> : null}
    </main>
  );
}
