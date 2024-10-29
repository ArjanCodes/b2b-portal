import { CourseCard } from "@/app/dashboard/(home)/courses/card";
import { searchCourses } from "@/lib/crud/courses";

type Props = {
  courseIds: Set<string>;
};

export const OwnedCourses = async (props: Props) => {
  const { courseIds } = props;

  const courses = await searchCourses({
    id: {
      in: Array.from(courseIds),
    },
  });

  return (
    <div className="grid h-full w-full grid-cols-1 gap-6 md:grid-cols-2">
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
  );
};
