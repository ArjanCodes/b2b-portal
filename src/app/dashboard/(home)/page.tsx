import { CourseCard } from "@/components/dashboard/analytics/course-card";
import { WelcomeCard } from "@/components/dashboard/analytics/welcome-card";
import { validateLuciaSession } from "@/lib/auth";
import { searchCourses } from "@/lib/crud/courses";
import { searchSeats } from "@/lib/crud/seats";
import { redirect } from "next/navigation";

export default async function Page() {
  const { user } = await validateLuciaSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  const seats = await searchSeats({ organizationId: user.organizationId });

  const courseIds = new Set(seats.map((seat) => seat.courseId));

  const courses = await searchCourses(
    {
      id: {
        in: Array.from(courseIds),
      },
    },
    {
      seats: {
        where: {
          organizationId: user.organizationId,
        },
      },
    },
    {
      orderBy: {
        seats: {
          _count: "desc",
        },
      },
    },
  );

  return (
    <main className="p-4 xl:gap-8 xl:p-6">
      <div className="grid gap-6">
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
      </div>
    </main>
  );
}
