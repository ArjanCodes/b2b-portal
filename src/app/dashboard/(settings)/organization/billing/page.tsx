import { redirect } from "next/navigation";
import { PageHeader } from "@/components/dashboard/page-section";
import { StartTour } from "@/components/tour/start-tour";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { UpdateBillingForm } from "@/features/billing/components/update";
import { getCustomerWithTaxIds } from "@/features/billing/stripe";
import { shouldShowTour } from "@/features/onboarding/core";
import { requireOrganization } from "@/lib/auth/rsc";

export default async function Page() {
  const { user, organization, session } = await requireOrganization();

  if (!organization.stripeCustomerId) {
    redirect("/auth/login");
  }

  const customer = await getCustomerWithTaxIds(organization.stripeCustomerId);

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
      <PageHeader title="Billing" />
      <UpdateBillingForm
        organization={organization}
        taxIdVerificationStatus={
          customer.tax_ids?.data[0]?.verification?.status || null
        }
      />
      {showOnboarding ? <StartTour tour="BILLING" /> : null}
    </main>
  );
}
