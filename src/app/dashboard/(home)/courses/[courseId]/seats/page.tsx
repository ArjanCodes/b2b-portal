import { UserIcon } from "lucide-react";
import { notFound } from "next/navigation";
import { Section } from "@/components/dashboard/page";
import { StartTour } from "@/components/tour/start-tour";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LoadingImage } from "@/components/ui/loading-image";
import { getCourseById } from "@/features/courses/db";
import {
  getLearnersByIds,
  getLearnersByOrganization,
} from "@/features/learners/db";
import { shouldShowTour } from "@/features/onboarding/core";
import { AssignSeats } from "@/features/seats/components/assign-seats";
import { BulkAssign } from "@/features/seats/components/file-upload";
import { SeatsTable } from "@/features/seats/components/seats-table";
import { getSeatsForCourse } from "@/features/seats/db";
import { parseDurationDays, partitionSeats } from "@/features/seats/term";
import { termLabel } from "@/features/seats/term-label";
import { isActiveOrg } from "@/lib/auth/policy";
import { requireActiveOrganization } from "@/lib/auth/rsc";

type Props = {
  params: Promise<{ courseId: string }>;
};

export default async function Page(props: Props) {
  const { user, organization, session } =
    await requireActiveOrganization("/dashboard/courses");

  const { courseId } = await props.params;

  const course = await getCourseById(courseId);

  if (!course) {
    notFound();
  }

  const seats = await getSeatsForCourse(user.organizationId, course.id);
  const { assigned: activeSeats, expired: expiredSeats } =
    partitionSeats(seats);

  const assignedSeats = [...activeSeats, ...expiredSeats];

  const freeSeats = seats.length - assignedSeats.length;

  const durationDays = parseDurationDays(course.metadata);

  const learnerIds = assignedSeats.flatMap((seat) =>
    seat.learnerId ? [seat.learnerId] : [],
  );
  const learnersById = new Map(
    (learnerIds.length ? await getLearnersByIds(learnerIds) : []).map(
      (learner) => [learner.id, learner],
    ),
  );

  const tableData = assignedSeats.map((seat) => {
    const learner = seat.learnerId ? learnersById.get(seat.learnerId) : null;
    return {
      id: seat.id,
      name: learner?.name || "Unknown",
      email: learner?.email || "Unknown",
      assignedAt:
        seat.state === "assigned"
          ? seat.assignedAt
          : (seat.assignedAt ?? seat.expiresAt),
      expiresAt: seat.expiresAt,
      durationDays: seat.durationDays,
    };
  });

  const learners = await getLearnersByOrganization(user.organizationId);

  const showOnboarding =
    shouldShowTour(user, session, "SEAT") &&
    !seats.length &&
    isActiveOrg(organization);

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
              <BreadcrumbLink href="/dashboard/courses">Courses</BreadcrumbLink>
            </BreadcrumbItem>{" "}
            <BreadcrumbSeparator />
            <BreadcrumbItem>{course ? course.name : "Course"}</BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbPage>{"Seats"}</BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <div className="flex flex-col gap-3" id="seat-step1">
        <div className="flex items-center gap-4">
          <div className="aspect-video w-24 shrink-0 overflow-hidden rounded-md">
            <LoadingImage
              src={course.imageUrl ?? ""}
              width={1280}
              height={720}
              sizes="96px"
              loading="eager"
              alt={course.name}
              className="size-full object-cover"
            />
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <h1 className="wrap-break-word text-[28px] leading-[1.1] font-semibold tracking-[-0.022em]">
              {course.name}
            </h1>
            <div
              className="flex w-fit items-center gap-2 text-sm text-muted-foreground"
              id="seat-step2"
            >
              <UserIcon className="size-4" />
              <span className="font-medium text-foreground">
                {freeSeats} of {seats.length} seat
                {seats.length === 1 ? "" : "s"} free
              </span>
            </div>
          </div>
        </div>
        {course.description ? (
          <p className="wrap-break-word max-w-prose text-base text-muted-foreground">
            {course.description}
          </p>
        ) : null}
      </div>
      <div className="flex flex-col gap-8" id="assign">
        <Card id="seat-step3">
          <CardHeader>
            <CardTitle>Assign seats</CardTitle>
            <CardDescription>
              Each seat gives one person {termLabel(durationDays).toLowerCase()}{" "}
              to this course and cannot be transferred.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <AssignSeats
              courseId={course.id}
              learners={learners.filter(
                (learner) =>
                  !activeSeats.some((seat) => seat.learnerId === learner.id),
              )}
            />
            <details
              className="group"
              id="seat-step7"
              open={showOnboarding || undefined}
            >
              <summary className="w-fit cursor-pointer text-sm font-medium text-muted-foreground hover:text-foreground">
                Upload a file instead
              </summary>
              <div className="mt-4 space-y-4">
                <p className="text-sm text-muted-foreground">
                  Upload a .xlsx or .csv file with name and email columns.
                </p>
                <BulkAssign courseId={course.id} />
              </div>
            </details>
          </CardContent>
        </Card>
        <Section id="seat-step10" title="Assigned seats">
          <SeatsTable data={tableData} courseName={course.name} />
        </Section>
      </div>
      {showOnboarding ? <StartTour tour="SEAT" /> : null}
    </main>
  );
}
