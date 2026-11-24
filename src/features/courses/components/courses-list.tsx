import type { Currency } from "@prisma/client";
import { isOrderableIn } from "@/features/courses/core";
import { getCoursesWithAvailableSeats } from "@/features/courses/db";
import { getSeatsByOrganization } from "@/features/seats/db";
import { parseDurationDays } from "@/features/seats/term";
import { requireUser } from "@/lib/auth/rsc";
import { CourseCard } from "./course-card";

type Props = {
  filterOwned?: boolean;
  currency: Currency;
};

export const CoursesList = async (props: Props) => {
  const { user } = await requireUser();

  await new Promise((resolve) => setTimeout(resolve, 300));

  const filterOwned = props.filterOwned;

  const seats = await getSeatsByOrganization(user.organizationId);

  const ownedCourseIds = new Set(
    seats
      .filter((seat) => seat.state !== "expired")
      .map((seat) => seat.courseId),
  );

  const allCourses = await getCoursesWithAvailableSeats(user.organizationId);

  // "Only owned" = the courses this org holds seats in, archived or not.
  // "Show all" = the live catalog (non-archived and priced in the org currency)
  // *plus* any owned course, so a course never disappears from "Show all" just
  // because it was archived or unpriced after the org bought into it (which
  // would make "Show all" a non-superset of owned).
  const courses = allCourses.filter((course) =>
    filterOwned
      ? ownedCourseIds.has(course.id)
      : (!course.archived && isOrderableIn(course, props.currency)) ||
        ownedCourseIds.has(course.id),
  );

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
          durationDays={parseDurationDays(course.metadata)}
          imageUrl={course.imageUrl ?? ""}
          name={course.name}
          description={course.description ?? ""}
          archived={course.archived}
        />
      ))}
    </div>
  );
};
