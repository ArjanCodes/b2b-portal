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
import { searchUsers } from "@/lib/crud/users";
import { StartImpersonation } from "../../start-impersonation";

type Props = {
  organizationId: string;
};

export const OrganizationUsers = async (props: Props) => {
  const { organizationId } = props;

  const { user } = await validateLuciaSession();

  const users = await searchUsers({
    organizationId,
  });

  return (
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
                <TableHead>Join date</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {
                // If there are no users in the organization, display a message
                users.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-6 text-center">
                      No users found.
                    </TableCell>
                  </TableRow>
                ) : null
              }

              {users.map((u) => {
                return (
                  <TableRow key={u.id} className="h-12">
                    <TableCell>{u.name}</TableCell>
                    <TableCell>{u.email}</TableCell>
                    <TableCell className="hidden md:table-cell">
                      {new Date(u.createdAt!).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      {u.role.charAt(0).toUpperCase() +
                        u.role.slice(1).toLowerCase()}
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
  );
};
