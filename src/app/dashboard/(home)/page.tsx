import { GetStarted } from "@/components/dashboard/home/get-started";
import { WelcomeCard } from "@/components/dashboard/home/welcome-card";
import { CourseCard } from "@/features/courses/components/course-card";
import { searchCourses } from "@/features/courses/db";
import { searchLearners } from "@/features/learners/db";
import { Video } from "@/features/onboarding/video";
import { searchSeats } from "@/features/seats/db";
import { validateBrowserSession } from "@/lib/auth/session";
import { OnboardingTour } from "@prisma/client";
import { redirect } from "next/navigation";

export default async function Page() {
  const { user, organization, session } = await validateBrowserSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified && !session.impersonatedBy && !session.impersonatedBy)
    redirect("/auth/email-verification");

  const [seats, learners] = await Promise.all([
    searchSeats({ organizationId: organization.id }),
    searchLearners({ organizationId: organization.id }),
  ]);

  const courseIds = new Set(seats.map((seat) => seat.courseId));

  const courses = await searchCourses({
    where: {
      id: {
        in: Array.from(courseIds),
      },
    },
    orderBy: {
      seats: {
        _count: "desc",
      },
    },
  });

  const hideOnboarding =
    !user?.isOnboardingEnabled ||
    Object.values(OnboardingTour).every(
      (tour) => !!user?.completedOnboardingTours?.includes(tour),
    );

  return (
    <main className="p-4 xl:gap-8 xl:p-6">
      {(!!courses.length && !!seats.length && !!learners.length) ||
      hideOnboarding ? (
        <div className="space-y-6">
          <WelcomeCard name={user.name} />
          {!!courses.length && !!seats.length && !!learners.length ? (
            <h1 className="text-2xl font-semibold">Courses you own</h1>
          ) : null}
          <div className="grid gap-6 xl:grid-cols-3">
            {(courses || []).map((course) => {
              return (
                <CourseCard
                  key={course.id}
                  id={course.id}
                  name={course.name}
                  imageUrl={course.imageUrl!}
                  description={course.description!}
                  archived={course.archived}
                />
              );
            })}
          </div>
        </div>
      ) : (
        <div className="container mx-auto my-4 w-full lg:my-8">
          <h1 className="text-center text-2xl font-semibold">
            Getting started
          </h1>
          <p className="mt-2 text-center text-muted-foreground">
            Complete the following steps to kickstart your journey.
          </p>
          <div className="mx-auto mt-8 aspect-video w-full max-w-2xl">
            <Video />
          </div>
          <div className="mx-auto mt-8 w-full max-w-2xl">
            <GetStarted
              courses={courses}
              learners={learners}
              seats={seats}
              completedOnboardingTours={user.completedOnboardingTours || []}
              organization={organization}
            />
          </div>
        </div>
      )}
    </main>
  );
}
