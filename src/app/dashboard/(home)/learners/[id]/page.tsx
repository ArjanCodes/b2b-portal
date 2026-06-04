import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { validateBrowserSession } from "@/lib/auth/session";
import { searchCourses } from "@/features/courses/db";
import { searchSeats } from "@/features/seats/db";
import db from "@/lib/db";
import { redirect } from "next/navigation";
import { SeatsManagement } from "@/features/learners/components/seat-management";
import { UpdateDetailsForm } from "@/features/learners/components/update-details-form";

export default async function Page({ params }: { params: { id: string } }) {
  const { user, session } = await validateBrowserSession();

  if (!user || !session) {
    redirect("/auth/login");
  }

  if (!user.emailVerified && !session.impersonatedBy)
    redirect("/auth/email-verification");

  const learner = await db.learner.findUnique({
    where: {
      id: params.id,
      organizationId: user.organizationId,
    },
    select: {
      id: true,
      name: true,
      email: true,
      seats: {
        include: {
          course: true,
        },
        where: {
          assignedAt: {
            not: null,
          },
        },
      },
    },
  });

  if (!learner) {
    redirect("/dashboard/learners");
  }

  // Get all courses and their available seats for this organization
  const [allCourses, organizationSeats] = await Promise.all([
    searchCourses({
      select: {
        id: true,
        name: true,
      },
    }),
    searchSeats({
      organizationId: user.organizationId,
    }),
  ]);

  // Calculate available courses with their available seat counts
  const availableCourses = allCourses
    .map((course) => {
      const courseSeats = organizationSeats.filter(
        (seat) => seat.courseId === course.id,
      );
      const availableSeats = courseSeats.filter(
        (seat) => !seat.learnerId && !seat.assignedAt,
      ).length;
      const learnerAlreadyHasSeat = learner.seats.some(
        (seat) => seat.course.id === course.id,
      );

      return {
        id: course.id,
        name: course.name,
        availableSeats,
        learnerAlreadyHasSeat,
      };
    })
    .filter(
      (course) => course.availableSeats > 0 && !course.learnerAlreadyHasSeat,
    );

  // Format current seats for the SeatsManagement component
  const currentSeats = learner.seats.map((seat) => ({
    id: seat.id,
    course: {
      id: seat.course.id,
      name: seat.course.name,
    },
    assignedAt: seat.assignedAt!,
  }));

  const hasAssignedSeats = currentSeats.length > 0;

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/dashboard">Home</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink href="/dashboard/learners">
                Learners
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbPage>
              {learner?.name}{" "}
              <span className="text-muted-foreground">({learner?.email})</span>
            </BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="text-lg font-semibold md:text-2xl">
          Learner: {learner?.name}
        </h1>
        <p className="text-sm text-muted-foreground md:text-base">
          You can view, update the learner&apos;s details and assign a seat to
          the learner.
        </p>
      </div>

      <div className="grid gap-6">
        <UpdateDetailsForm
          learner={learner}
          hasAssignedSeats={hasAssignedSeats}
        />
        <SeatsManagement
          learnerId={learner.id}
          availableCourses={availableCourses}
          currentSeats={currentSeats}
        />
      </div>
    </main>
  );
}
