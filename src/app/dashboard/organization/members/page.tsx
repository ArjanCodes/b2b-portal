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
  });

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
            <CardTitle>Invitations</CardTitle>
            <CardDescription>Manage organization invitations</CardDescription>
          </CardHeader>
          <CardContent>
            {invitations.map((member) => (
              <ul key={member.id} className="flex items-center gap-4">
                <li>
                  {member.name} - {member.email}
                </li>
              </ul>
            ))}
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
      <div>
        <Card>
          <CardHeader>
            <CardTitle>Organization members</CardTitle>
            <CardDescription>
              Add, remove, and manage organization members
            </CardDescription>
          </CardHeader>
          <CardContent>
            {members.map((member) => (
              <ul key={member.id} className="flex items-center gap-4">
                <li>
                  {member.name} - {member.email}
                </li>
              </ul>
            ))}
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
