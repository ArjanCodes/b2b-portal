import { OnboardingTour } from "@prisma/client";
import { GetStarted } from "@/components/dashboard/home/get-started";
import { WelcomeCard } from "@/components/dashboard/home/welcome-card";
import { PageHeader, PageTitle } from "@/components/ui/page-header";
import { CourseCard } from "@/features/courses/components/course-card";
import { getCoursesByIds } from "@/features/courses/db";
import { countLearnersByOrganization } from "@/features/learners/db";
import { Video } from "@/features/onboarding/video";
import { getSeatCoursesByOrganization } from "@/features/seats/db";
import { parseDurationDays } from "@/features/seats/term";
import { requireOrganization } from "@/lib/auth/rsc";

export default async function Page() {
  const { user, organization } = await requireOrganization();

  const [seats, learnerCount] = await Promise.all([
    getSeatCoursesByOrganization(organization.id),
    countLearnersByOrganization(organization.id),
  ]);

  const courseIds = new Set(seats.map((seat) => seat.courseId));

  const courses = await getCoursesByIds(Array.from(courseIds));

  const hideOnboarding =
    !user?.isOnboardingEnabled ||
    Object.values(OnboardingTour).every(
      (tour) => !!user?.completedOnboardingTours?.includes(tour),
    );

  return (
    <main className="p-4 xl:gap-8 xl:p-6">
      {(!!courses.length && !!seats.length && !!learnerCount) ||
      hideOnboarding ? (
        <div className="space-y-6">
          <PageHeader title={`Welcome back, ${user.name}!`} />
          <WelcomeCard />
          {courses.length && seats.length && learnerCount ? (
            <h2 className="text-xl leading-none font-semibold tracking-tight">
              Courses you own
            </h2>
          ) : null}
          <div className="grid gap-6 xl:grid-cols-3">
            {(courses || []).map((course, index) => {
              return (
                <CourseCard
                  key={course.id}
                  eager={index === 0}
                  id={course.id}
                  durationDays={parseDurationDays(course.metadata)}
                  name={course.name}
                  imageUrl={course.imageUrl ?? ""}
                  description={course.description ?? ""}
                  archived={course.archived}
                />
              );
            })}
          </div>
        </div>
      ) : (
        <div className="container mx-auto my-4 w-full lg:my-8">
          <PageTitle className="text-center">Getting started</PageTitle>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            Complete the following steps to kickstart your journey.
          </p>
          <div className="mx-auto mt-8 aspect-video w-full max-w-2xl">
            <Video />
          </div>
          <div className="mx-auto mt-8 w-full max-w-2xl">
            <GetStarted
              courseCount={courses.length}
              learnerCount={learnerCount}
              seatCount={seats.length}
              completedOnboardingTours={user.completedOnboardingTours || []}
              organization={organization}
            />
          </div>
        </div>
      )}
    </main>
  );
}
