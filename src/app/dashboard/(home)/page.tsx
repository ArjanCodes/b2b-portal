import { CourseCard } from "@/components/dashboard/home/course-card";
import { GetStarted } from "@/components/dashboard/home/get-started";
import { WelcomeCard } from "@/components/dashboard/home/welcome-card";
import { validateBrowserSession } from "@/lib/auth/session";
import { searchCourses } from "@/lib/crud/courses";
import { searchLearners } from "@/lib/crud/learners";
import { searchSeats } from "@/lib/crud/seats";
import { OnboardingTour } from "@prisma/client";
import { redirect } from "next/navigation";

export default async function Page() {
  const { user, organization } = await validateBrowserSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!organization.active) {
    redirect("/auth/in-review");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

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
    (courses && seats && learners) ||
    !user?.isOnboardingEnabled ||
    Object.values(OnboardingTour).every(
      (tour) => !!user?.completedOnboardingTours?.includes(tour),
    );

  return (
    <main className="p-4 xl:gap-8 xl:p-6">
      {hideOnboarding ? (
        <div className="space-y-6">
          <WelcomeCard name={user.name} />
          <div className="grid gap-6 xl:grid-cols-3">
            {courses.map((course) => {
              return (
                <CourseCard
                  key={course.id}
                  id={course.id}
                  name={course.name}
                  imageUrl={course.imageUrl!}
                  description={course.description!}
                />
              );
            })}
          </div>
        </div>
      ) : (
        <div className="container mx-auto mt-16 w-full">
          <h1 className="text-center text-2xl font-semibold">
            Getting started
          </h1>
          <p className="mt-2 text-center text-muted-foreground">
            Complete the following steps to kickstart your journey.
          </p>
          <div className="mx-auto mt-8 aspect-video w-full max-w-2xl">
            <iframe
              src="https://www.youtube.com/embed/DgGx5jfbm88?si=hunJDGlL0Sje0rQx"
              title="ArjanCodes - Business Portal Overview"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
              className="h-full w-full"
            ></iframe>
          </div>
          <div className="mx-auto mt-8 w-full max-w-2xl">
            <GetStarted
              courses={courses}
              learners={learners}
              seats={seats}
              completedOnboardingTours={user.completedOnboardingTours || []}
            />
          </div>
        </div>
      )}
    </main>
  );
}
