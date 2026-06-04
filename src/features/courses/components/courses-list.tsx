import { validateBrowserSession } from "@/lib/auth/session";
import { searchCourses } from "@/features/courses/db";
import { searchSeats } from "@/features/seats/db";
import { redirect } from "next/navigation";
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

  const courseIds = new Set(seats.map((seat) => seat.courseId));

  const courses = await searchCourses({
    where: {
      id: {
        in: filterOwned ? [...courseIds] : undefined,
      },
      seats: {},
      archived: {
        not: filterOwned ? undefined : true,
      },
    },
    select: {
      id: true,
      name: true,
      description: true,
      imageUrl: true,
      seats: {
        where: {
          organizationId: user.organizationId,
        },
      },
      archived: true,
    },
    orderBy: {
      // Order by seat count in descending order
      seats: {
        _count: "desc",
      },
    },
  });

  return (
    <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
      {courses.length === 0 && (
        <div>
          <p className="ml-2 text-muted-foreground">
            You don't own any courses yet.
          </p>
        </div>
      )}
      {(courses || []).map((course, index) => (
        <CourseCard
          key={index}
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
