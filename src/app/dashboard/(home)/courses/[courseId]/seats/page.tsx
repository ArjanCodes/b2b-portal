import { UserCheckIcon, UserIcon } from "lucide-react";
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
import { isSeatExpired, seatState } from "@/features/seats/term";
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

  const assignedSeats = seats.filter(
    (seat): seat is typeof seat & { learnerId: string; assignedAt: Date } =>
      Boolean(seat.learnerId && seat.assignedAt),
  );

  const availableSeats = seats.filter(
    (seat) => seatState(seat) === "available",
  ).length;

  const tableData = await Promise.all(
    assignedSeats.map(async (seat) => {
      const learner = await getLearnerById(seat.learnerId);
      return {
        id: seat.id,
        name: learner?.name || "Unknown",
        email: learner?.email || "Unknown",
        assignedAt: seat.assignedAt,
        expiresAt: seat.expiresAt,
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
        className="grid items-center gap-8 p-2 pb-6 xl:grid-cols-2"
        id="seat-step1"
      >
        <div className="order-2 space-y-4 xl:order-1">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
            {course.name}
          </h1>
          <p className="text-base text-muted-foreground md:text-lg">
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

          <div className="flex items-center gap-4" id="seat-step2">
            <div className="flex items-center gap-2 text-primary">
              <UserIcon className="size-5" />
              <span className="font-medium">
                {assignedSeats.length === 0
                  ? "No seats assigned"
                  : `${assignedSeats.length} seat${assignedSeats.length > 1 ? "s" : ""} assigned`}
              </span>
            </div>
            <Separator orientation="vertical" className="h-6" />
            <div className="flex items-center gap-2 text-primary">
              <UserCheckIcon className="size-5" />
              <span className="font-medium">
                {availableSeats === 0
                  ? "No seats remaining"
                  : `${availableSeats} seat${availableSeats > 1 ? "s" : ""} remaining`}
              </span>
            </div>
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
              You can assign seats for your learners to join the course. There
              is a grace period of 24 hours for the assigned seats to be
              confirmed. After the grace period, the assigned seats will be made
              permanent.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <AssignSeats
              courseId={course.id}
              learners={learners.filter(
                (learner) =>
                  !assignedSeats.some(
                    (seat) =>
                      seat.learnerId === learner.id && !isSeatExpired(seat),
                  ),
              )}
            />
            <Separator className="my-2" />

            <div className="space-y-4" id="seat-step7">
              <div className="text-muted-foreground">
                Alternatively, you can bulk upload the list of learners to
                assign seats. The file should be in .xlsx or .csv format.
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
            <CardDescription className="md:text-base">
              You can view the list of assigned seats here. You can also
              unassign seats if the grace period of 24 hours has not passed.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SeatsTable data={tableData} />
          </CardContent>
        </Card>
      </div>
      {showOnboarding ? <StartTour tour="SEAT" /> : null}
    </main>
  );
}
