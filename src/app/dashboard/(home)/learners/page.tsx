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
import { Separator } from "@/components/ui/separator";
import { validateBrowserSession } from "@/lib/auth/session";
import { searchLearners } from "@/lib/crud/learners";
import db from "@/lib/db";
import { redirect } from "next/navigation";
import { AddLearnersManual } from "./create";
import { AddLearnersFileUpload } from "./file-upload";
import { Onboarding } from "./onboarding";
import { LearnersTable } from "./table";

export default async function Page() {
  const { user, organization, session } = await validateBrowserSession();

  if (!user || !session) {
    redirect("/auth/login");
  }

  if (!user.emailVerified && !session.impersonatedBy)
    redirect("/auth/email-verification");

  const learners = await searchLearners({
    organizationId: user.organizationId,
  });

  const data = await Promise.all(
    learners.map(async (learner) => ({
      id: learner.id,
      name: learner.name,
      email: learner.email,
      courses: await db.seat
        .findMany({
          where: {
            organizationId: user.organizationId,
            learnerId: learner.id,
          },
          select: {
            course: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        })
        .then((seats) => seats.map((seat) => seat.course.name)),
    })),
  );

  const courses = await db.course.findMany({
    select: {
      id: true,
      name: true,
      seats: {
        where: {
          organizationId: user.organizationId,
          assignedAt: null,
          learnerId: null,
        },
      },
    },
  });

  const showOnboarding =
    !session.impersonatedBy &&
    user.isOnboardingEnabled &&
    !(user?.completedOnboardingTours || []).includes("LEARNER") &&
    !learners.length &&
    organization.active;

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/dashboard">Home</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbPage>Learners</BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <div className="flex flex-col gap-2" id="learner-step1">
        <h1 className="text-lg font-semibold md:text-2xl">Learners</h1>
        <p className="text-sm text-muted-foreground md:text-base">
          You can view and manage all the learners that are part of your
          organization. You can also add new learners to your organization.
        </p>
      </div>

      <Card id="learner-step2">
        <CardHeader>
          <CardTitle className="font-semibold md:text-xl">
            Add new learners
          </CardTitle>
          <CardDescription className="md:text-base">
            You can add new learners to your organization by either filling in
            their details manually or by importing a csv/xlsx file. You can
            optionally assign them to a course.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <AddLearnersManual
            courses={courses.filter((course) => course.seats.length > 0)}
            disabled={!organization.active}
          />
          <Separator className="my-2" />
          <div className="space-y-4" id="learner-step6">
            <div className="text-muted-foreground">
              Alternatively, you can bulk upload the list of learners to add.
              The file should be in .xlsx or .csv format.
            </div>
            <AddLearnersFileUpload />
          </div>
        </CardContent>
      </Card>
      <Card id="learner-step9">
        <CardHeader>
          <CardTitle className="font-semibold md:text-xl">
            View learners
          </CardTitle>
        </CardHeader>
        <CardContent>
          <LearnersTable data={data} />
        </CardContent>
      </Card>
      {showOnboarding ? <Onboarding /> : null}
    </main>
  );
}
