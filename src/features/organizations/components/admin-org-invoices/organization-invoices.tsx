import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toInvoiceView } from "@/features/billing/core";
import { getOrganizationById } from "@/features/organizations/db";
import stripe from "@/lib/integrations/stripe";
import { stripeDashboardUrl } from "@/lib/integrations/stripe-dashboard";
import { Invoices } from "./table";

type Props = {
  organizationId: string;
};

export const OrganizationInvoices = async (props: Props) => {
  const { organizationId } = props;

  const organization = await getOrganizationById(organizationId);

  if (!organization?.stripeCustomerId) {
    return null;
  }

  const invoices = await stripe.invoices.list({
    customer: organization.stripeCustomerId,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Organization invoices</CardTitle>
        <CardDescription>
          View and manage organization invoices.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Invoices
          data={invoices.data.map(toInvoiceView).map((view) => ({
            id: view.id,
            number: view.number,
            status: view.status,
            dueDate: view.dueDate ?? 0,
            dashboardUrl: stripeDashboardUrl("invoices", view.id),
          }))}
        />
      </CardContent>
    </Card>
  );
};
