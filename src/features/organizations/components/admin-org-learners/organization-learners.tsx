import { PageHeader } from "@/components/ui/page-header";
import { toLearnerTableRows } from "@/features/learners/core";
import { getLearnersWithSeats } from "@/features/learners/db";
import { getOrganizationById } from "@/features/organizations/db";
import { CreateLearner } from "./create";
import { Learners } from "./table";

type Props = {
  organizationId: string;
};

export const OrganizationLearners = async (props: Props) => {
  const { organizationId } = props;

  const [organization, learners] = await Promise.all([
    getOrganizationById(organizationId),
    getLearnersWithSeats(organizationId),
  ]);

  if (!organization) {
    return (
      <p className="text-sm text-muted-foreground">Organization not found.</p>
    );
  }

  return (
    <>
      <PageHeader
        title="Learners"
        description={`Employees of ${organization.name} who can hold a seat. Assign courses from the Seats page.`}
        action={<CreateLearner />}
      />
      <Learners
        data={toLearnerTableRows(learners)}
        organizationName={organization.name}
      />
    </>
  );
};
