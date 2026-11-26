import { PageHeader } from "@/components/ui/page-header";
import { getOrganizationById } from "@/features/organizations/db";
import { InvoicesList } from "./invoices-list";

type Props = {
  organizationId: string;
  status?: string | string[];
  page?: string | string[];
  pageSize?: string | string[];
};

export const OrganizationInvoices = async (props: Props) => {
  const { organizationId, status, page, pageSize } = props;
  const organization = await getOrganizationById(organizationId);

  if (!organization) {
    return (
      <p className="text-sm text-muted-foreground">Organization not found.</p>
    );
  }

  return (
    <>
      <PageHeader
        title="Invoices"
        description={`Stripe invoices for ${organization.name}.`}
      />
      <InvoicesList
        pathname={`/admin/organizations/${organizationId}/invoices`}
        status={status}
        page={page}
        pageSize={pageSize}
        defaultStatus="all"
        organizationId={organizationId}
      />
    </>
  );
};
