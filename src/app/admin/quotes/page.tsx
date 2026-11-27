import { AdminPage } from "@/components/admin/page";
import { PageHeader } from "@/components/ui/page-header";
import { getCourses } from "@/features/courses/db";
import { getOrganizationOptions } from "@/features/organizations/db";
import { CreateQuote, QuotesList } from "@/features/quotes/components";
import { requireSysAdmin } from "@/lib/auth/rsc";

export default async function Page(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireSysAdmin();
  const { status, organization, page, pageSize } = await props.searchParams;
  const organizationId =
    typeof organization === "string" ? organization : undefined;
  const [courses, organizations] = await Promise.all([
    getCourses(),
    getOrganizationOptions(),
  ]);

  return (
    <AdminPage>
      <PageHeader
        title="Quotes"
        description="Stripe quotes across every organization. Open quotes also appear in the Inbox."
      />
      <QuotesList
        pathname="/admin/quotes"
        status={status}
        page={page}
        pageSize={pageSize}
        defaultStatus="open"
        organizationId={organizationId}
        showOrganizationFilter
        action={
          <CreateQuote
            key={organizationId}
            organizationId={organizationId}
            organizations={organizations}
            courses={courses.filter((course) => !course.archived)}
          />
        }
      />
    </AdminPage>
  );
}
