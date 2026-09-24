import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { OrganizationStatusRow } from "@/features/organizations/components/admin-organization-status";
import { getAndValidateAdminUser } from "@/features/organizations/core";
import { getOrganizationById } from "@/features/organizations/db";
import { stripeDashboardUrl } from "@/lib/integrations/stripe-dashboard";
import { UpdateOrganization } from "./form";

type Props = {
  organizationId: string;
};

export const OrganizationDetails = async (props: Props) => {
  const { organizationId } = props;

  const organization = await getOrganizationById(organizationId);
  const adminEmail = await getAndValidateAdminUser(organizationId).then(
    (adminUser) => adminUser.email,
    () => "no admin user",
  );

  return (
    <div className="grid gap-4">
      {organization ? (
        <OrganizationStatusRow
          organizationId={organization.id}
          status={organization.status}
          adminEmail={adminEmail}
        />
      ) : null}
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
    </div>
  );
};
