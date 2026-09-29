import { notFound } from "next/navigation";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { OrganizationInvoices } from "@/features/organizations/components/admin-org-invoices";
import { OrganizationLearners } from "@/features/organizations/components/admin-org-learners";
import { OrganizationSeats } from "@/features/organizations/components/admin-org-seats";
import { OrganizationUsers } from "@/features/organizations/components/admin-org-users";
import { OrganizationDetails } from "@/features/organizations/components/admin-organization-details";
import { getOrganizationById } from "@/features/organizations/db";
import { OrganizationQuotes } from "@/features/quotes/components";
import { requireSysAdmin } from "@/lib/auth/rsc";

export default async function Page({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;
  await requireSysAdmin();

  const organization = await getOrganizationById(organizationId);

  if (!organization) {
    notFound();
  }

  return (
    <main className="flex flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/admin">Admin</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink href="/admin/organizations">
                Organizations
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbPage>{organization.name}</BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      <div className="grid gap-6">
        <Tabs defaultValue="details" className="w-full">
          <TabsList>
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="invoices">Invoices</TabsTrigger>
            <TabsTrigger value="quotes">Quotes</TabsTrigger>
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="seats">Seats</TabsTrigger>
            <TabsTrigger value="learners">Learners</TabsTrigger>
          </TabsList>
          <TabsContent value="details">
            <OrganizationDetails organizationId={organization.id} />
          </TabsContent>
          <TabsContent value="invoices">
            <OrganizationInvoices organizationId={organization.id} />
          </TabsContent>
          <TabsContent value="quotes">
            <OrganizationQuotes organizationId={organization.id} />
          </TabsContent>
          <TabsContent value="users">
            <OrganizationUsers organizationId={organization.id} />
          </TabsContent>
          <TabsContent value="seats">
            <OrganizationSeats organizationId={organization.id} />
          </TabsContent>
          <TabsContent value="learners">
            <OrganizationLearners organizationId={organization.id} />
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}
