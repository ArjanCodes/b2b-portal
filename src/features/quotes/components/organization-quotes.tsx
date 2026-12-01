import { PageHeader } from "@/components/ui/page-header";
import { getCourses } from "@/features/courses/db";
import { taxCustomerOf } from "@/features/orders/core";
import { getOrganizationById } from "@/features/organizations/db";
import { CreateQuote } from "./create";
import { QuotesList } from "./quotes-list";

type Props = {
  organizationId: string;
  status?: string | string[];
  page?: string | string[];
  pageSize?: string | string[];
};

export const OrganizationQuotes = async (props: Props) => {
  const { organizationId, status, page, pageSize } = props;
  const [organization, courses] = await Promise.all([
    getOrganizationById(organizationId),
    getCourses(),
  ]);

  if (!organization) {
    return (
      <p className="text-sm text-muted-foreground">Organization not found.</p>
    );
  }

  return (
    <>
      <PageHeader
        title="Quotes"
        description={`Stripe quotes for ${organization.name}.`}
      />
      <QuotesList
        pathname={`/admin/organizations/${organizationId}/quotes`}
        status={status}
        page={page}
        pageSize={pageSize}
        defaultStatus="all"
        organizationId={organizationId}
        action={
          <CreateQuote
            organizationId={organizationId}
            currency={organization.currency}
            discountPercentage={organization.discountPercentage}
            taxCustomer={taxCustomerOf(organization)}
            courses={courses.filter((course) => !course.archived)}
          />
        }
      />
    </>
  );
};
