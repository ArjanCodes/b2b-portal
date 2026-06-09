import { notFound } from "next/navigation";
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
import { CoursesForm } from "@/features/courses/components/admin-courses-form";
import { searchCourses } from "@/features/courses/db";
import { validateBrowserSession } from "@/lib/auth/session";

export default async function Page() {
  const { user, session } = await validateBrowserSession();

  if (!user || !session || !user.isSysAdmin) {
    notFound();
  }

  const data = await searchCourses({
    orderBy: {
      name: "asc",
    },
  });
  return (
    <div className="grid gap-4 p-4 lg:gap-6 lg:p-6">
      <div>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/admin">Admin</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbPage>Courses</BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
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
