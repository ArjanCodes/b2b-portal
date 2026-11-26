import { AdminPage } from "@/components/admin/page";
import { PageHeader } from "@/components/ui/page-header";
import { CoursesForm } from "@/features/courses/components/admin-courses-form";
import { getCourses } from "@/features/courses/db";
import { requireSysAdmin } from "@/lib/auth/rsc";

export default async function Page() {
  await requireSysAdmin();

  const data = await getCourses();
  return (
    <AdminPage>
      <PageHeader
        title="Courses"
        description="Choose which courses organizations can see and order."
      />
      <CoursesForm
        courses={data.map((c) => ({
          id: c.id,
          title: c.name,
          description: c.description || "",
          visible: !c.archived,
        }))}
      />
    </AdminPage>
  );
}
