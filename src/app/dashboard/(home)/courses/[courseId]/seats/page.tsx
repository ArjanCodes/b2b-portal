import { UserIcon } from "lucide-react";
import { notFound } from "next/navigation";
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
import { Separator } from "@/components/ui/separator";
import { MarkdownDescriptionDialog } from "@/features/courses/components/markdown-description-dialog";
import { loadCourseContent } from "@/features/courses/content";
import { getCourseById } from "@/features/courses/db";
import {
  getLearnerById,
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

  const durationDays = parseDurationDays(course.metadata);

  const tableData = await Promise.all(
    assignedSeats.map(async (seat) => {
      const learner = seat.learnerId
        ? await getLearnerById(seat.learnerId)
        : null;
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
    }),
  );

  const learners = await getLearnersByOrganization(user.organizationId);

  const showOnboarding =
    shouldShowTour(user, session, "SEAT") &&
    !seats.length &&
    isActiveOrg(organization);

  const markdownDescription = await loadCourseContent(course.slug);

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
      <div
        className="grid grid-cols-1 items-center gap-8 p-2 pb-6 xl:grid-cols-2"
        id="seat-step1"
      >
        <div className="order-2 min-w-0 space-y-4 xl:order-1">
          <h1 className="wrap-break-word text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
            {course.name}
          </h1>
          <p className="wrap-break-word text-base text-muted-foreground md:text-lg">
            {course.description}{" "}
            {markdownDescription && (
              <MarkdownDescriptionDialog
                description={markdownDescription}
                trigger={
                  <span className="cursor-pointer font-medium text-primary">
                    Read more...
                  </span>
                }
              />
            )}
          </p>

          <div className="flex items-center gap-2 text-primary" id="seat-step2">
            <UserIcon className="size-5" />
            <span className="font-medium">
              {assignedSeats.length} of {seats.length} seat
              {seats.length === 1 ? "" : "s"} assigned
            </span>
          </div>
        </div>
        <div className="order-1 overflow-hidden rounded-lg xl:order-2 xl:w-[480px]">
          <LoadingImage
            src={course.imageUrl ?? ""}
            width={1280}
            height={720}
            alt={course.name}
          />
        </div>
      </div>
      <div className="flex flex-col gap-8" id="assign">
        <Card id="seat-step3">
          <CardHeader>
            <CardTitle className="font-semibold md:text-xl">
              Assign seats
            </CardTitle>
            <CardDescription className="md:text-base">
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
            <Separator className="my-2" />

            <div className="space-y-4" id="seat-step7">
              <div className="text-muted-foreground">
                Or upload a .xlsx or .csv file with name and email columns.
              </div>

              <BulkAssign courseId={course.id} />
            </div>
          </CardContent>
        </Card>
        <Card id="seat-step10">
          <CardHeader>
            <CardTitle className="font-semibold md:text-xl">
              Assigned seats
            </CardTitle>
          </CardHeader>
          <CardContent>
            <SeatsTable data={tableData} courseName={course.name} />
          </CardContent>
        </Card>
      </div>
      {showOnboarding ? <StartTour tour="SEAT" /> : null}
    </main>
  );
}
