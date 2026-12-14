import type { Currency } from "@prisma/client";
import { isListedCourse } from "@/features/courses/core";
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

  const courses = allCourses.filter((course) =>
    isListedCourse(course, {
      ownedCourseIds,
      currency: props.currency,
      onlyOwned: Boolean(filterOwned),
    }),
  );

  // Prisma cannot order by a filtered relation count.
  courses.sort((a, b) => {
    if (a.archived !== b.archived) return a.archived ? 1 : -1;
    return b.seats.length - a.seats.length;
  });

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
      {courses.length === 0 && (
        <div>
          <p className="ml-2 text-muted-foreground">
            You don&apos;t own any courses yet.
          </p>
        </div>
      )}
      {(courses || []).map((course, index) => (
        <CourseCard
          key={course.id}
          eager={index === 0}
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
