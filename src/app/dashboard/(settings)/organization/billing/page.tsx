import { redirect } from "next/navigation";
import { StartTour } from "@/components/tour/start-tour";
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
import { UpdateBillingForm } from "@/features/billing/components/update";
import { getCustomerWithTaxIds } from "@/features/billing/stripe";
import { shouldShowTour } from "@/features/onboarding/core";
import { BillingCurrency } from "@/features/organizations/components/billing-currency";
import { findCurrencyLock, otherCurrency } from "@/features/organizations/core";
import { requireOrganization } from "@/lib/auth/rsc";

export default async function Page() {
  const { user, organization, session } = await requireOrganization();

  if (!organization.stripeCustomerId) {
    redirect("/auth/login");
  }

  const [customer, currencyLock] = await Promise.all([
    getCustomerWithTaxIds(organization.stripeCustomerId),
    findCurrencyLock(
      organization.stripeCustomerId,
      organization.currency,
      otherCurrency(organization.currency),
    ),
  ]);

  const showOnboarding = shouldShowTour(user, session, "BILLING");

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
          <CardContent className="grid gap-8">
            <BillingCurrency
              currency={organization.currency}
              lockKind={currencyLock?.kind ?? null}
            />
            <UpdateBillingForm
              organization={organization}
              taxIdVerificationStatus={
                customer.tax_ids?.data[0]?.verification?.status || null
              }
            />
          </CardContent>
        </Card>
      </div>
      {showOnboarding ? <StartTour tour="BILLING" /> : null}
    </main>
  );
}
