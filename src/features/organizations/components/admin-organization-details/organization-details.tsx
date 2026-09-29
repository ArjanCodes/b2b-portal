import { getOrganizationById } from "@/features/organizations/db";
import { stripeDashboardUrl } from "@/lib/integrations/stripe-dashboard";
import { UpdateOrganization } from "./form";

type Props = {
  organizationId: string;
};

export const OrganizationDetails = async (props: Props) => {
  const { organizationId } = props;

  const organization = await getOrganizationById(organizationId);

  if (!organization) {
    return (
      <p className="text-sm text-muted-foreground">Organization not found.</p>
    );
  }

  return (
    <UpdateOrganization
      organization={organization}
      stripeCustomerUrl={
        organization.stripeCustomerId
          ? stripeDashboardUrl("customers", organization.stripeCustomerId)
          : null
      }
    />
  );
};
