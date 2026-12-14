import { PageTitle } from "@/components/ui/page-header";
import { countUsersByOrganization, hasSysAdminUsers } from "@/features/auth/db";
import { getCourses } from "@/features/courses/db";
import { loadOrganizationOpenItems } from "@/features/inbox/load";
import { countLearnersByOrganization } from "@/features/learners/db";
import { taxCustomerOf } from "@/features/orders/core";
import { ActivateOrganization } from "@/features/organizations/components/admin-organization-status";
import { OrganizationStatusBadge } from "@/features/organizations/components/organization-status-badge";
import { getAndValidateAdminUser } from "@/features/organizations/core";
import { getOrganizationById } from "@/features/organizations/db";
import { countSeatsByOrganization } from "@/features/seats/db";
import { OverviewActions } from "./actions";
import { AtAGlance } from "./at-a-glance";
import { OpenItems } from "./open-items";
import { SummaryCards } from "./summary-cards";

const NO_OPEN_ITEMS = { draftInvoices: [], openQuotes: [] };

type Props = {
  organizationId: string;
};

export const OrganizationOverview = async (props: Props) => {
  const { organizationId } = props;

  const [
    organization,
    openItems,
    adminUser,
    courses,
    userCount,
    seatCounts,
    learnerCount,
    isProtected,
  ] = await Promise.all([
    getOrganizationById(organizationId),
    getOrganizationById(organizationId).then((organization) =>
      organization ? loadOrganizationOpenItems(organization) : NO_OPEN_ITEMS,
    ),
    getAndValidateAdminUser(organizationId).then(
      ({ id, name, email }) => ({ id, name, email }),
      () => null,
    ),
    getCourses(),
    countUsersByOrganization(organizationId),
    countSeatsByOrganization(organizationId),
    countLearnersByOrganization(organizationId),
    hasSysAdminUsers(organizationId),
  ]);

  if (!organization) {
    return null;
  }

  const { status } = organization;

  return (
    <div className="grid grid-cols-1 gap-6">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex max-w-full min-w-0 flex-wrap items-center gap-3">
          <PageTitle className="max-w-full truncate">
            {organization.name}
          </PageTitle>
          <OrganizationStatusBadge status={status} />
        </div>
        <OverviewActions
          organizationId={organizationId}
          organizationName={organization.name}
          currency={organization.currency}
          discountPercentage={organization.discountPercentage}
          taxCustomer={taxCustomerOf(organization)}
          status={status}
          adminUser={adminUser}
          courses={courses}
          canDelete={!isProtected}
          activate={
            status === "PENDING" ? (
              <ActivateOrganization
                organizationId={organizationId}
                organizationName={organization.name}
                adminEmail={adminUser?.email ?? "no admin user"}
              />
            ) : null
          }
        />
      </div>
      <OpenItems isPending={status === "PENDING"} openItems={openItems} />
      <SummaryCards
        organizationId={organizationId}
        users={userCount}
        seats={seatCounts}
        learners={learnerCount}
      />
      <AtAGlance organization={organization} adminUser={adminUser} />
    </div>
  );
};
