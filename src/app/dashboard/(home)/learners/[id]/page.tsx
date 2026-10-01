import { redirect } from "next/navigation";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { SeatsManagement } from "@/features/learners/components/seat-management";
import { UpdateDetailsForm } from "@/features/learners/components/update-details-form";
import { getAvailableCoursesForLearner } from "@/features/learners/core";
import { getLearnerWithAssignedSeats } from "@/features/learners/db";
import { isSeatExpired } from "@/features/seats/term";
import { requireUser } from "@/lib/auth/rsc";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { user } = await requireUser();

  const learner = await getLearnerWithAssignedSeats(id, user.organizationId);

  if (!learner) {
    redirect("/dashboard/learners");
  }

  const availableCourses = await getAvailableCoursesForLearner(
    user.organizationId,
    learner.seats
      .filter((seat) => !isSeatExpired(seat))
      .map((seat) => seat.course.id),
  );

  const currentSeats = learner.seats
    .filter(
      (seat): seat is typeof seat & { assignedAt: Date } =>
        seat.assignedAt !== null,
    )
    .map((seat) => ({
      id: seat.id,
      course: {
        id: seat.course.id,
        name: seat.course.name,
      },
      assignedAt: seat.assignedAt,
      durationDays: seat.durationDays,
      expiresAt: seat.expiresAt,
    }));

  const hasAssignedSeats = currentSeats.some((seat) => !isSeatExpired(seat));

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
          learnerName={learner.name}
          availableCourses={availableCourses}
          currentSeats={currentSeats}
        />
      </div>
    </main>
  );
}
