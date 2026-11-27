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
import { PageHeader } from "@/components/ui/page-header";
import { UpdateBillingForm } from "@/features/billing/components/update";
import { getCustomerWithTaxIds } from "@/features/billing/stripe";
import { shouldShowTour } from "@/features/onboarding/core";
import { BillingCurrency } from "@/features/organizations/components/billing-currency";
import { findCurrencyLock, otherCurrency } from "@/features/organizations/core";
import { isOrganizationAdmin } from "@/lib/auth/policy";
import { requireOrganization } from "@/lib/auth/rsc";

export default async function Page() {
  const { user, organization, session } = await requireOrganization();
  const isAdmin = isOrganizationAdmin(user);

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

  const showOnboarding = isAdmin && shouldShowTour(user, session, "BILLING");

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
      <PageHeader title="Billing" />
      <div>
        <Card>
          <CardHeader id="billing-step1">
            <CardTitle>Billing information</CardTitle>
            <CardDescription>
              {isAdmin
                ? "Manage your organization's billing information. This will be used when generating invoices."
                : "View your organization's billing information. Only organization admins can edit billing settings."}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-8">
            <BillingCurrency
              currency={organization.currency}
              lockKind={currencyLock?.kind ?? null}
              readOnly={!isAdmin}
            />
            <UpdateBillingForm
              organization={organization}
              taxIdVerificationStatus={
                customer.tax_ids?.data[0]?.verification?.status || null
              }
              readOnly={!isAdmin}
            />
          </CardContent>
        </Card>
      </div>
      {showOnboarding ? <StartTour tour="BILLING" /> : null}
    </main>
  );
}
