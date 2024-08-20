import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { validateLuciaSession } from "@/lib/auth";
import { getOrganizationById } from "@/lib/crud/organizations";
import { searchUsers } from "@/lib/crud/users";
import { notFound } from "next/navigation";
import { StartImpersonation } from "../../start-impersonation";

export default async function Page({ params }: { params: { orgId: string } }) {
  const { user, session } = await validateLuciaSession();

  if (!user || !session || !user.isSysAdmin) {
    notFound();
  }

  const organization = await getOrganizationById(params.orgId);

  if (!organization) {
    notFound();
  }

  const users = await searchUsers({
    organizationId: organization.id,
  });

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl">
          Organization: {organization.name}
        </h1>
      </div>

      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Organization details</CardTitle>
            <CardDescription>
              View and manage organization details.
            </CardDescription>
          </CardHeader>
          <CardContent></CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Users</CardTitle>
            <CardDescription>View and manage users.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead className="hidden md:block">Date</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((u) => {
                    return (
                      <TableRow key={u.id} className="h-12">
                        <TableCell>{u.name}</TableCell>
                        <TableCell>{u.email}</TableCell>
                        <TableCell className="hidden md:table-cell">
                          {new Date(u.createdAt!).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="flex items-center justify-end gap-4">
                          {u.id !== user?.id ? (
                            <StartImpersonation userId={u.id} />
                          ) : null}
                          {u.id !== user?.id ? (
                            <Button variant="destructive" size="sm">
                              Delete
                            </Button>
                          ) : null}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
