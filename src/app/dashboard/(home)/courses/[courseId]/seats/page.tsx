import { UserIcon } from "lucide-react";
import { notFound } from "next/navigation";
import { Section } from "@/components/dashboard/page-section";
import { StartTour } from "@/components/tour/start-tour";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { LoadingImage } from "@/components/ui/loading-image";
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
import { isSeatExpired, parseDurationDays } from "@/features/seats/term";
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

  const assignedSeats = seats.filter(
    (seat): seat is typeof seat & { learnerId: string; assignedAt: Date } =>
      Boolean(seat.learnerId && seat.assignedAt),
  );

  const durationDays = parseDurationDays(course.metadata);

  const tableData = await Promise.all(
    assignedSeats.map(async (seat) => {
      const learner = await getLearnerById(seat.learnerId);
      return {
        id: seat.id,
        name: learner?.name || "Unknown",
        email: learner?.email || "Unknown",
        assignedAt: seat.assignedAt,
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
        className="grid items-center gap-8 xl:grid-cols-[minmax(0,1fr)_320px] xl:gap-12"
        id="seat-step1"
      >
        <div className="order-2 flex flex-col gap-2.5 xl:order-1">
          <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.025em]">
            {course.name}
          </h1>
          <p className="max-w-[600px] text-sm leading-relaxed text-muted-foreground">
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

          <div
            className="mt-1 flex items-center gap-2 text-[13.5px] text-primary"
            id="seat-step2"
          >
            <UserIcon className="size-4" />
            <span className="font-medium">
              {assignedSeats.length} of {seats.length} seat
              {seats.length === 1 ? "" : "s"} assigned
            </span>
          </div>
        </div>
        <div className="order-1 overflow-hidden rounded-lg xl:order-2">
          <LoadingImage
            src={course.imageUrl ?? ""}
            width={1280}
            height={720}
            alt={course.name}
          />
        </div>
      </div>
      <Section
        id="seat-step3"
        title="Assign seats"
        description={`Each seat gives one person ${termLabel(durationDays).toLowerCase()} to this course and cannot be transferred.`}
      >
        <AssignSeats
          courseId={course.id}
          learners={learners.filter(
            (learner) =>
              !assignedSeats.some(
                (seat) => seat.learnerId === learner.id && !isSeatExpired(seat),
              ),
          )}
        />
        <div className="mt-3 flex flex-col gap-3" id="seat-step7">
          <p className="max-w-[680px] text-sm leading-relaxed text-muted-foreground">
            Or upload a .xlsx or .csv file with name and email columns.
          </p>
          <BulkAssign courseId={course.id} />
        </div>
      </Section>
      <Section id="seat-step10" title="Assigned seats">
        <SeatsTable data={tableData} courseName={course.name} />
      </Section>
      {showOnboarding ? <StartTour tour="SEAT" /> : null}
    </main>
  );
}
