import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getOrganizationById } from "@/features/organizations/db";
import { stripeDashboardUrl } from "@/lib/integrations/stripe-dashboard";
import { UpdateOrganization } from "./form";

type Props = {
  organizationId: string;
};

export const OrganizationDetails = async (props: Props) => {
  const { organizationId } = props;

  const organization = await getOrganizationById(organizationId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Organization details</CardTitle>
        <CardDescription>View and manage organization details.</CardDescription>
      </CardHeader>
      <CardContent>
        {organization ? (
          <UpdateOrganization
            organization={organization}
            stripeCustomerUrl={
              organization.stripeCustomerId
                ? stripeDashboardUrl("customers", organization.stripeCustomerId)
                : null
            }
          />
        ) : (
          "Organization not found."
        )}
      </CardContent>
    </Card>
  );
};
