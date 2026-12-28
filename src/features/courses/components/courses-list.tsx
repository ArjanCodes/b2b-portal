import type { Currency } from "@prisma/client";
import { isListedCourse } from "@/features/courses/core";
import type { getCoursesWithAvailableSeats } from "@/features/courses/db";
import { parseDurationDays } from "@/features/seats/term";
import { CourseCard } from "./course-card";

type Props = {
  allCourses: Awaited<ReturnType<typeof getCoursesWithAvailableSeats>>;
  /** Courses the organization holds a seat for that has not expired. */
  ownedCourseIds: Set<string>;
  filterOwned?: boolean;
  currency: Currency;
};

export const CoursesList = ({
  allCourses,
  ownedCourseIds,
  ...props
}: Props) => {
  const courses = allCourses.filter((course) =>
    isListedCourse(course, {
      ownedCourseIds,
      currency: props.currency,
      onlyOwned: Boolean(props.filterOwned),
    }),
  );

  // Prisma cannot order by a filtered relation count.
  courses.sort((a, b) => {
    if (a.archived !== b.archived) return a.archived ? 1 : -1;
    return b._count.seats - a._count.seats;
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
