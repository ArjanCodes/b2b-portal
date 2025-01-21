import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { validateBrowserSession } from "@/lib/auth/session";
import { getOrganizationById } from "@/lib/crud/organizations";
import { notFound } from "next/navigation";
import { OrganizationDetails } from "./details";
import { OrganizationInvoices } from "./invoices";
import { OrganizationLearners } from "./learners";
import { OrganizationSeats } from "./seats";
import { OrganizationUsers } from "./users";

export default async function Page({
  params,
}: {
  params: { organizationId: string };
}) {
  const { user, session } = await validateBrowserSession();

  if (!user || !session || !user.isSysAdmin) {
    notFound();
  }

  const organization = await getOrganizationById(params.organizationId);

  if (!organization) {
    notFound();
  }

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl">
          Organization: {organization.name}
        </h1>
      </div>

      <div className="grid gap-6">
        <Tabs defaultValue="details" className="w-full">
          <TabsList>
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="invoices">Invoices</TabsTrigger>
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
