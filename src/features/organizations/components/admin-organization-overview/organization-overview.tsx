import { getCourses } from "@/features/courses/db";
import {
  ActivateOrganization,
  ToggleOrganizationStatus,
} from "@/features/organizations/components/admin-organization-status";
import { OrganizationStatusBadge } from "@/features/organizations/components/organization-status-badge";
import { getAndValidateAdminUser } from "@/features/organizations/core";
import { getOrganizationById } from "@/features/organizations/db";
import { OverviewActions } from "./actions";

type Props = {
  organizationId: string;
};

export const OrganizationOverview = async (props: Props) => {
  const { organizationId } = props;

  const [organization, adminUser, courses] = await Promise.all([
    getOrganizationById(organizationId),
    getAndValidateAdminUser(organizationId).then(
      ({ id, email }) => ({ id, email }),
      () => null,
    ),
    getCourses(),
  ]);

  if (!organization) {
    return null;
  }

  const { status } = organization;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">
          {organization.name}
        </h1>
        <OrganizationStatusBadge status={status} />
        {status === "ACTIVE" || status === "DISABLED" ? (
          <ToggleOrganizationStatus
            organizationId={organizationId}
            status={status}
          />
        ) : null}
      </div>
      <OverviewActions
        organizationId={organizationId}
        adminUser={adminUser}
        courses={courses}
        activate={
          status === "PENDING" ? (
            <ActivateOrganization
              organizationId={organizationId}
              adminEmail={adminUser?.email ?? "no admin user"}
            />
          ) : null
        }
      />
    </div>
  );
};
