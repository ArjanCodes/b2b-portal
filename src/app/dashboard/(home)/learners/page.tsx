import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { validateLuciaSession } from "@/lib/auth";
import { searchLearners } from "@/lib/crud/learners";
import { redirect } from "next/navigation";
import { AddLearnersManual } from "./create";
import { AddLearnersFileUpload } from "./file-upload";
import { LearnersTable } from "./table";

export default async function Page() {
  const { user } = await validateLuciaSession();

  if (!user) {
    redirect("/auth/login");
  }

  const learners = await searchLearners({
    organizationId: user.organizationId,
  });

  const data = learners.map((learner) => ({
    id: learner.id,
    name: learner.name,
    email: learner.email,
  }));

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
            their details manually or by importing a csv/xlsx file.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="form" className="w-full">
            <TabsList className="grid w-full max-w-md grid-cols-2">
              <TabsTrigger value="form">Manual</TabsTrigger>
              <TabsTrigger value="upload">File Upload</TabsTrigger>
            </TabsList>
            <TabsContent value="form" className="max-w-2xl">
              <div className="my-4 text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                Add learners manually by filling in their details.
              </div>
              <AddLearnersManual />
            </TabsContent>
            <TabsContent value="upload" className="max-w-2xl">
              <AddLearnersFileUpload />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </main>
  );
}
