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
import { validateLuciaSession } from "@/lib/auth";
import { searchInvitations } from "@/lib/crud/invitations";
import { getOrganizationById } from "@/lib/crud/organizations";
import { searchUsers } from "@/lib/crud/users";
import { UserRoundPlusIcon } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MemberTable, TableMember } from "./table";

const Members = async () => {
  const { user } = await validateLuciaSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  const organization = await getOrganizationById(user.organizationId);

  if (!organization) {
    redirect("/auth/login");
  }

  const members = await searchUsers({
    organizationId: organization.id,
  });

  const invitations = await searchInvitations({
    organizationId: organization.id,
    status: {
      not: "ACCEPTED",
    },
  });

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
        status:
          invitation.expiresAt < new Date() ? "invitation expired" : "invited",
      })),
    ) as TableMember[];

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/dashboard">Home</BreadcrumbLink>
            </BreadcrumbItem>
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
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl">Members</h1>
      </div>
      <div>
        <Card>
          <CardHeader>
            <CardTitle>Organization members</CardTitle>
            <CardDescription>
              Add, remove, and manage organization members
            </CardDescription>
          </CardHeader>
          <CardContent>
            <MemberTable data={tableData} />
          </CardContent>
          <CardFooter>
            <Button asChild>
              <Link href="/dashboard/organization/members/add">
                <UserRoundPlusIcon className="mr-2 size-4" />
                Add member
              </Link>
            </Button>
          </CardFooter>
        </Card>
      </div>
    </main>
  );
};

export default Members;
