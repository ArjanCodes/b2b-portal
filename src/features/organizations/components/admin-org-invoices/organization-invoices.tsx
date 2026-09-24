import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
          data={invoices.data.map((invoice) => ({
            id: invoice.id,
            number: invoice.number || "",
            status: invoice.status || "draft",
            dueDate: invoice.due_date || 0,
            dashboardUrl: stripeDashboardUrl("invoices", invoice.id),
          }))}
        />
      </CardContent>
    </Card>
  );
};
