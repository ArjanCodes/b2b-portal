import { UserRoundPlusIcon } from "lucide-react";
import Link from "next/link";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getUsersByOrganization } from "@/features/auth/db";
import {
  MemberTable,
  type TableMember,
} from "@/features/organizations/components/members-table";
import { getUnacceptedInvitationsByOrganization } from "@/features/organizations/db";
import { isOrganizationAdmin } from "@/lib/auth/policy";
import { requireOrganization } from "@/lib/auth/rsc";

export default async function Page() {
  const { user, organization } = await requireOrganization();
  const isAdmin = isOrganizationAdmin(user);

  const members = await getUsersByOrganization(organization.id);

  const invitations = await getUnacceptedInvitationsByOrganization(
    organization.id,
  );

  const tableData = members
    .map((member) => ({
      id: member.id,
      name: member.name,
      email: member.email,
      role: member.role,
      status: "active",
    }))
    .concat(
      invitations.map((invitation) => ({
        id: invitation.id,
        name: invitation.name || "",
        email: invitation.email,
        role: invitation.role,
        status: invitation.expiresAt < new Date() ? "expired" : "invited",
      })),
    ) as TableMember[];

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>Settings</BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink href="/dashboard/organization">
                Organization
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbPage>Members</BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <div>
        <Card>
          <CardHeader>
            <CardTitle>Organization members</CardTitle>
            <CardDescription>
              {isAdmin
                ? "View and manage organization members. You can add a new member by clicking the button below."
                : "View organization members. Only organization admins can invite or manage members."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <MemberTable data={tableData} canManage={isAdmin} />
          </CardContent>
          {isAdmin ? (
            <CardFooter>
              <div>
                <Button asChild>
                  <Link href="/dashboard/organization/members/add">
                    <UserRoundPlusIcon className="mr-2 size-4" />
                    Add member
                  </Link>
                </Button>
              </div>
            </CardFooter>
          ) : null}
        </Card>
      </div>
    </main>
  );
}
