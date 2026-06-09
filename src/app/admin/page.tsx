import { notFound } from "next/navigation";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { searchUsers } from "@/features/auth/db";
import { CreateOrganization } from "@/features/organizations/components/admin-create-organization";
import { OrganizationsDataTable } from "@/features/organizations/components/admin-organizations-table";
import { searchOrganizations } from "@/features/organizations/db";
import { searchSeats } from "@/features/seats/db";
import { validateBrowserSession } from "@/lib/auth/session";

export default async function Page() {
  const { user, session } = await validateBrowserSession();

  if (!user || !session || !user.isSysAdmin) {
    notFound();
  }

  const organizations = await searchOrganizations({});

  const data = await Promise.all(
    organizations.map(async (org) => {
      const [users, seats] = await Promise.all([
        searchUsers(
          { organizationId: org.id },
          {
            orderBy: { createdAt: "asc" },
          },
        ),
        searchSeats({ organizationId: org.id }),
      ]);

      return {
        id: org.id || "N/A",
        name: org.name || "N/A",
        status: org.active ? "active" : "pending",
        createdAt: org.createdAt,
        adminEmail:
          (users || []).find((user) => user.role === "ADMIN")?.email || "N/A",
        lastActive: (users || []).find((user) => user.role === "ADMIN")
          ?.lastActive,
        usersCount: users.length || 0,
        seatsCount: seats.length || 0,
        hasSysAdminUsers: users.some((user) => user.isSysAdmin),
        notes: org.notes || "",
      };
    }),
  );

  return (
    <div className="grid gap-4 p-4 lg:gap-6 lg:p-6">
      <div>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>Admin</BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbPage>Organizations</BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Organizations</CardTitle>
          <CardDescription>
            You can view and manage organizations here. By clicking on an
            organization, you can view and manage users within that
            organization.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <OrganizationsDataTable data={data} />
        </CardContent>
        <CardFooter>
          <CreateOrganization />
        </CardFooter>
      </Card>
    </div>
  );
}
