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
import { LearnersTable } from "./table";

export default async function Page() {
  const { user, organization } = await validateBrowserSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!organization.active) {
    redirect("/auth/in-review");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  const learners = await searchLearners({
    organizationId: user.organizationId,
  });

  const data = learners.map((learner) => ({
    id: learner.id,
    name: learner.name,
    email: learner.email,
  }));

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

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <Card>
        <CardHeader>
          <CardTitle className="font-semibold md:text-xl">Learners</CardTitle>
          <CardDescription className="md:text-base">
            You can view all the learners that are part of your organization.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <LearnersTable data={data} />
        </CardContent>
      </Card>
      <Card>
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
          />
          <Separator className="my-2" />
          <div className="text-muted-foreground">
            Alternatively, you can bulk upload the list of learners to add. The
            file should be in .xlsx or .csv format.
          </div>
          <AddLearnersFileUpload />
        </CardContent>
      </Card>
    </main>
  );
}
