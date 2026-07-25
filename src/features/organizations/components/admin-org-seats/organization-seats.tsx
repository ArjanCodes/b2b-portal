import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getCourses } from "@/features/courses/db";
import { getLearnerById } from "@/features/learners/db";
import { getSeatsByOrganization } from "@/features/seats/db";
import { CreateEmptySeats } from "./create";
import { SeatsTable } from "./table";

type Props = {
  organizationId: string;
};

export const OrganizationSeats = async (props: Props) => {
  const { organizationId } = props;

  const [seats, courses] = await Promise.all([
    getSeatsByOrganization(organizationId),
    getCourses(),
  ]);

  const learners = await Promise.all(
    seats.map((seat) => {
      return seat.learnerId ? getLearnerById(seat.learnerId) : null;
    }),
  );

  const tableData = seats.map((seat) => {
    const course = courses.find((course) => course.id === seat.courseId);
    const learner = learners.find((learner) => learner?.id === seat.learnerId);

    return {
      id: seat.id,
      name: learner?.name || "",
      email: learner?.email || "",
      course: {
        id: course?.id || "",
        name: course?.name || "",
      },
      assignedAt: seat.assignedAt || null,
    };
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Seats</CardTitle>
        <CardDescription>View and manage seats.</CardDescription>
      </CardHeader>
      <CardContent>
        <SeatsTable data={tableData} />
      </CardContent>
      <CardFooter>
        <CreateEmptySeats organizationId={organizationId} courses={courses} />
      </CardFooter>
    </Card>
  );
};
