import { validateLuciaSession } from "@/lib/auth";
import { getOrganizationById } from "@/lib/crud/organizations";
import stripe from "@/lib/stripe";
import { notFound, redirect } from "next/navigation";
import { InvoicesTable } from "./table";

type Props = {};

const Page = async (props: Props) => {
  const { user } = await validateLuciaSession();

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
    <div className="container mx-auto">
      <InvoicesTable data={invoices.data} />
    </div>
  );
};

export default Page;
