import { StartTour } from "@/components/tour/start-tour";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { PageHeader } from "@/components/ui/page-header";
import { CoursesFilter } from "@/features/courses/components/courses-filter";
import { CoursesList } from "@/features/courses/components/courses-list";
import { getCoursesWithAvailableSeats } from "@/features/courses/db";
import { shouldShowTour } from "@/features/onboarding/core";
import { getSeatCoursesByOrganization } from "@/features/seats/db";
import { isActiveOrg } from "@/lib/auth/policy";
import { requireOrganization } from "@/lib/auth/rsc";

export default async function Page({
  searchParams,
}: {
  searchParams?: Promise<{
    filterOwned?: boolean;
  }>;
}) {
  const { user, organization, session } = await requireOrganization();

  const filterOwned = (await searchParams)?.filterOwned;

  // Read together and render without streaming: the list is quick to load, and
  // a streamed list showed each course twice for a moment while React revealed it.
  const [seats, allCourses] = await Promise.all([
    getSeatCoursesByOrganization(user.organizationId),
    getCoursesWithAvailableSeats(user.organizationId),
  ]);

  const ownedCourseIds = new Set(
    seats
      .filter((seat) => seat.state !== "expired")
      .map((seat) => seat.courseId),
  );

  const showOnboarding =
    shouldShowTour(user, session, "ORDER") &&
    !seats.length &&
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
            <BreadcrumbPage>Courses</BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <PageHeader
        id="order-step1"
        title="Courses"
        description="Browse all available courses or filter to the ones you own."
      />
      {seats.length ? <CoursesFilter /> : null}
      <CoursesList
        allCourses={allCourses}
        ownedCourseIds={ownedCourseIds}
        filterOwned={filterOwned}
        currency={organization.currency}
      />
      {showOnboarding ? <StartTour tour="ORDER" /> : null}
    </main>
  );
}
