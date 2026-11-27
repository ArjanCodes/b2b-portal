import { PageHeader } from "@/components/ui/page-header";
import { getCourses } from "@/features/courses/db";
import { getLearnersByIds } from "@/features/learners/db";
import { getSeatsByOrganization } from "@/features/seats/db";
import { CreateEmptySeats } from "./create";
import { type SeatRow, SeatsTable } from "./table";

type Props = {
  organizationId: string;
};

export const OrganizationSeats = async (props: Props) => {
  const { organizationId } = props;

  const [seats, courses] = await Promise.all([
    getSeatsByOrganization(organizationId),
    getCourses(),
  ]);

  const learnerIds = [
    ...new Set(seats.flatMap((seat) => seat.learnerId ?? [])),
  ];
  const learners = await getLearnersByIds(learnerIds);

  const learnersById = new Map(
    learners.map(({ id, name, email }) => [id, { name, email }]),
  );
  const courseNames = new Map(
    courses.map((course) => [course.id, course.name]),
  );

  const rows: SeatRow[] = seats.map((seat) => ({
    id: seat.id,
    courseId: seat.courseId,
    courseName: courseNames.get(seat.courseId) ?? "Unknown course",
    learner: seat.learnerId ? (learnersById.get(seat.learnerId) ?? null) : null,
    assignedAt: seat.assignedAt,
    expiresAt: seat.expiresAt,
    state: seat.state,
  }));

  return (
    <>
      <PageHeader
        title="Seats"
        description="Purchased course seats and who holds them. Select seats to assign or revoke in bulk."
        action={
          courses.length > 0 ? (
            <CreateEmptySeats
              organizationId={organizationId}
              courses={courses}
            />
          ) : null
        }
      />
      <SeatsTable data={rows} organizationId={organizationId} />
    </>
  );
};
