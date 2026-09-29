import { getCourses } from "@/features/courses/db";
import { CreateQuote } from "./create";
import { QuotesList } from "./quotes-list";

type Props = {
  organizationId: string;
  status?: string | string[];
};

export const OrganizationQuotes = async (props: Props) => {
  const { organizationId, status } = props;
  const courses = await getCourses();

  return (
    <QuotesList
      pathname={`/admin/organizations/${organizationId}/quotes`}
      status={status}
      defaultStatus="all"
      organizationId={organizationId}
      action={
        <CreateQuote
          organizationId={organizationId}
          courses={courses.filter((course) => !course.archived)}
        />
      }
    />
  );
};
