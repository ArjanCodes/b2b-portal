import { PageHeader, Section } from "@/components/dashboard/page-section";
import { StartTour } from "@/components/tour/start-tour";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { getCoursesWithAvailableSeats } from "@/features/courses/db";
import {
  AddLearnersFileUpload,
  AddLearnersManual,
} from "@/features/learners/components/add-learners";
import { LearnersTable } from "@/features/learners/components/learners-table";
import { toLearnerTableRows } from "@/features/learners/core";
import { getLearnersWithSeats } from "@/features/learners/db";
import { shouldShowTour } from "@/features/onboarding/core";
import { isActiveOrg } from "@/lib/auth/policy";
import { requireOrganization } from "@/lib/auth/rsc";

export default async function Page() {
  const { user, organization, session } = await requireOrganization();

  const learners = await getLearnersWithSeats(user.organizationId);

  const data = toLearnerTableRows(learners);

  const courses = await getCoursesWithAvailableSeats(user.organizationId);

  const showOnboarding =
    shouldShowTour(user, session, "LEARNER") &&
    !learners.length &&
    isActiveOrg(organization);

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/dashboard">Home</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbPage>Learners</BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <PageHeader
        id="learner-step1"
        title="Learners"
        description="You can view and manage all the learners that are part of your organization. You can also add new learners to your organization."
      />
      <Section
        id="learner-step2"
        title="Add new learners"
        description="You can add new learners to your organization by either filling in their details manually or by importing a csv/xlsx file. You can optionally assign them a seat. A seat stays with that person and cannot be transferred."
      >
        <AddLearnersManual
          courses={courses
            .filter((course) => course.seats.length > 0)
            .map((course) => ({
              name: course.name,
              id: course.id,
              // `seats` from getCoursesWithAvailableSeats is already filtered
              // to unassigned seats, so its length is the available count.
              availableSeats: course.seats.length,
            }))}
          disabled={!isActiveOrg(organization)}
        />
        <div className="mt-3 flex flex-col gap-3" id="learner-step6">
          <p className="max-w-[680px] text-sm leading-relaxed text-muted-foreground">
            Alternatively, you can bulk upload the list of learners to add. The
            file should be in .xlsx or .csv format.
          </p>
          <AddLearnersFileUpload />
        </div>
      </Section>
      <Section id="learner-step9" title="View learners">
        <LearnersTable data={data} />
      </Section>
      {showOnboarding ? <StartTour tour="LEARNER" /> : null}
    </main>
  );
}
