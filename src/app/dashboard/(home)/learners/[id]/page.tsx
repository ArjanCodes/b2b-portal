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
import {
  getAvailableCoursesForLearner,
  toLearnerSeatSummary,
} from "@/features/learners/core";
import { getLearnerWithAssignedSeats } from "@/features/learners/db";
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

  const { activeCourseIds, currentSeats, hasAssignedSeats } =
    toLearnerSeatSummary(learner.seats);

  const availableCourses = await getAvailableCoursesForLearner(
    user.organizationId,
    activeCourseIds,
  );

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

      <div className="grid grid-cols-1 gap-6">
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
