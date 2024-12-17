import { GetStarted } from "@/components/dashboard/home/get-started";
import { validateBrowserSession } from "@/lib/auth/session";
import { searchLearners } from "@/lib/crud/learners";
import { getOrganizationById } from "@/lib/crud/organizations";
import { searchSeats } from "@/lib/crud/seats";
import stripe from "@/lib/stripe";
import { redirect } from "next/navigation";
import Stripe from "stripe";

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

  const stripeCustomer = (await stripe.customers.retrieve(
    organization.stripeCustomerId!,
    { expand: ["tax_ids"] },
  )) as Stripe.Customer;

  if (!stripeCustomer) {
    redirect("/auth/login");
  }

  const [learners, invoices, seats] = await Promise.all([
    searchLearners({
      organizationId: organization.id,
    }),
    await stripe.invoices.list({
      customer: stripeCustomer.id,
    }),
    await searchSeats({
      organizationId: organization.id,
    }),
  ]);

  return (
    <main className="p-4 xl:gap-8 xl:p-6">
      <div className="container mx-auto mt-16 w-full">
        <h1 className="text-center text-2xl font-semibold">Getting started</h1>
        <p className="mt-2 text-center text-muted-foreground">
          Complete the following steps to kickstart your journey.
        </p>
        <div className="mx-auto mt-8 w-full max-w-2xl">
          <GetStarted
            taxId={stripeCustomer.tax_ids?.data[0]?.value || ""}
            billingAddress={stripeCustomer.address || null}
            learnerCount={learners.length || 0}
            invoicesCount={invoices.data.length || 0}
            seatCount={seats.length || 0}
          />
        </div>
      </div>
    </main>
  );
}
