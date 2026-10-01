import { UserRoundPlusIcon } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard/page-section";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { getUsersByOrganization } from "@/features/auth/db";
import {
  MemberTable,
  type TableMember,
} from "@/features/organizations/components/members-table";
import { getUnacceptedInvitationsByOrganization } from "@/features/organizations/db";
import { requireOrganization } from "@/lib/auth/rsc";

export default async function Page() {
  const { organization } = await requireOrganization();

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
      <PageHeader
        title="Organization members"
        description="View and manage organization members. You can add a new member by clicking the button below."
      />
      <div className="flex flex-col gap-4">
        <MemberTable data={tableData} />
        <Button asChild className="w-fit">
          <Link href="/dashboard/organization/members/add">
            <UserRoundPlusIcon className="mr-2 size-4" />
            Add member
          </Link>
        </Button>
      </div>
    </main>
  );
}
