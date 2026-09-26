import {
  getOrganizationById,
  hasSysAdminUsers,
} from "@/features/organizations/db";
import { stripeDashboardUrl } from "@/lib/integrations/stripe-dashboard";
import { DeleteOrganization } from "./delete";
import { UpdateOrganization } from "./form";

type Props = {
  organizationId: string;
};

export const OrganizationDetails = async (props: Props) => {
  const { organizationId } = props;

  const [organization, isProtected] = await Promise.all([
    getOrganizationById(organizationId),
    hasSysAdminUsers(organizationId),
  ]);

  if (!organization) {
    return (
      <p className="text-sm text-muted-foreground">Organization not found.</p>
    );
  }

  return (
    <>
      <UpdateOrganization
        organization={organization}
        stripeCustomerUrl={
          organization.stripeCustomerId
            ? stripeDashboardUrl("customers", organization.stripeCustomerId)
            : null
        }
      />
      {isProtected ? null : (
        <div className="flex justify-end">
          <DeleteOrganization organizationId={organization.id} />
        </div>
      )}
    </>
  );
};
