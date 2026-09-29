import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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

  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Organization details</CardTitle>
          <CardDescription>
            View and manage organization details.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {organization ? (
            <UpdateOrganization
              organization={organization}
              stripeCustomerUrl={
                organization.stripeCustomerId
                  ? stripeDashboardUrl(
                      "customers",
                      organization.stripeCustomerId,
                    )
                  : null
              }
            />
          ) : (
            "Organization not found."
          )}
        </CardContent>
      </Card>
      {organization && !isProtected ? (
        <div className="flex justify-end">
          <DeleteOrganization organizationId={organization.id} />
        </div>
      ) : null}
    </div>
  );
};
