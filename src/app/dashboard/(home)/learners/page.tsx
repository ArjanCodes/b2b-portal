import { Section } from "@/components/dashboard/page";
import { StartTour } from "@/components/tour/start-tour";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Separator } from "@/components/ui/separator";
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
        description="View, add, and manage your organization's learners."
      />

      <Card id="learner-step2">
        <CardHeader>
          <CardTitle>Add new learners</CardTitle>
          <CardDescription>
            Add learners below or upload a CSV or Excel file. Assigned seats
            cannot be transferred.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <AddLearnersManual
            courses={courses
              .filter((course) => course.seats.length > 0)
              .map((course) => ({
                name: course.name,
                id: course.id,
                availableSeats: course.seats.length,
              }))}
            disabled={!isActiveOrg(organization)}
          />
          <Separator className="my-2" />
          <div className="space-y-4" id="learner-step6">
            <div className="text-sm text-muted-foreground">
              Or upload a .xlsx or .csv file.
            </div>
            <AddLearnersFileUpload />
          </div>
        </CardContent>
      </Card>
      <Section id="learner-step9" title="View learners">
        <LearnersTable data={data} />
      </Section>
      {showOnboarding ? <StartTour tour="LEARNER" /> : null}
    </main>
  );
}
