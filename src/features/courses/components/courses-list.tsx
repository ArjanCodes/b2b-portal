import type { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { searchCourses } from "@/features/courses/db";
import { searchSeats } from "@/features/seats/db";
import { validateBrowserSession } from "@/lib/auth/session";
import { CourseCard } from "./course-card";

type Props = {
  filterOwned?: boolean;
};

export const CoursesList = async (props: Props) => {
  const { user } = await validateBrowserSession();

  if (!user) {
    redirect("/auth/login");
  }

  await new Promise((resolve) => setTimeout(resolve, 300));

  const filterOwned = props.filterOwned;

  const seats = await searchSeats({
    organizationId: user.organizationId,
  });

  const ownedCourseIds = [...new Set(seats.map((seat) => seat.courseId))];

  // "Only owned" = the courses this org holds seats in, archived or not.
  // "Show all" = the live catalog (non-archived) *plus* any owned course, so a
  // course never disappears from "Show all" just because it was archived after
  // the org bought into it (which would make "Show all" a non-superset of owned).
  const where: Prisma.CourseWhereInput = filterOwned
    ? { id: { in: ownedCourseIds } }
    : { OR: [{ archived: { not: true } }, { id: { in: ownedCourseIds } }] };

  const courses = await searchCourses({
    where,
    select: {
      id: true,
      name: true,
      description: true,
      imageUrl: true,
      // Pre-filter to unassigned seats so `seats.length` is the org's remaining
      // (purchased-but-unassigned) seat count for the course.
      seats: {
        where: {
          organizationId: user.organizationId,
          assignedAt: null,
          learnerId: null,
        },
      },
      archived: true,
    },
  });

  // Live (non-archived) courses first, then by remaining seat count descending.
  // Prisma can't order by a filtered relation count, so we sort the pre-filtered
  // counts here instead of in the DB.
  courses.sort((a, b) => {
    if (a.archived !== b.archived) return a.archived ? 1 : -1;
    return b.seats.length - a.seats.length;
  });

  return (
    <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
      {courses.length === 0 && (
        <div>
          <p className="ml-2 text-muted-foreground">
            You don&apos;t own any courses yet.
          </p>
        </div>
      )}
      {(courses || []).map((course) => (
        <CourseCard
          key={course.id}
          id={course.id}
          imageUrl={course.imageUrl!}
          name={course.name}
          description={course.description!}
          archived={course.archived}
        />
      ))}
    </div>
  );
};
