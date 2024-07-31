import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { validateLuciaSession } from "@/lib/auth";
import { getOrganizationById } from "@/lib/crud/organizations";
import stripe from "@/lib/stripe";
import { redirect } from "next/navigation";
import Stripe from "stripe";
import { UpdateBillingForm } from "./update-billing";
import { UpdateOrganizationForm } from "./update-organization";

const Organization = async () => {
  const { user } = await validateLuciaSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  const organization = await getOrganizationById(user.organizationId);

  if (!organization) {
    redirect("/auth/login");
  }

  let customerAddress = null;

  if (organization.stripeCustomerId) {
    const customer = (await stripe.customers.retrieve(
      organization.stripeCustomerId,
    )) as Stripe.Customer | null;

    if (customer) {
      customerAddress = customer.address;
    }
  }

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl">Organization</h1>
      </div>
      <div>
        <Card>
          <CardHeader>
            <CardTitle>Organization Details</CardTitle>
            <CardDescription>Update your organization details</CardDescription>
          </CardHeader>
          <CardContent>
            <UpdateOrganizationForm name={organization.name} />
          </CardContent>
        </Card>
      </div>
      {organization.stripeCustomerId && customerAddress ? (
        <div>
          <Card>
            <CardHeader>
              <CardTitle>Billing</CardTitle>
              <CardDescription>
                Manage your organization&apos;s billing information
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              <h3 className="font-medium">Billing Address</h3>
              <UpdateBillingForm
                stripeCustomerId={organization.stripeCustomerId}
                billingAddress={customerAddress}
              />
            </CardContent>
          </Card>
        </div>
      ) : null}
    </main>
  );
};

export default Organization;
