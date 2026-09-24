import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CoursesForm } from "@/features/courses/components/admin-courses-form";
import { getCourses } from "@/features/courses/db";
import { requireSysAdmin } from "@/lib/auth/rsc";

export default async function Page() {
  await requireSysAdmin();

  const data = await getCourses();
  return (
    <div className="grid gap-4 p-4 lg:gap-6 lg:p-6">
      <Card>
        <CardHeader>
          <CardTitle>Courses</CardTitle>
          <CardDescription>
            You can update your course visibility here.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CoursesForm
            courses={data.map((c) => ({
              id: c.id,
              title: c.name,
              description: c.description || "",
              visible: !c.archived,
            }))}
          />
        </CardContent>
      </Card>
    </div>
  );
}
