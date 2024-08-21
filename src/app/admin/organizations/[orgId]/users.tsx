import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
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
import { searchInvitations } from "@/lib/crud/invitations";
import { searchUsers } from "@/lib/crud/users";
import { CreateUser } from "./create-user";
import { DeleteUser } from "./delete-user";

type Props = {
  organizationId: string;
};

export const OrganizationUsers = async (props: Props) => {
  const { organizationId } = props;

  const { user } = await validateLuciaSession();

  const [users, invitations] = await Promise.all([
    searchUsers({ organizationId }),
    searchInvitations({ organizationId }),
  ]);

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
                <TableHead>Status</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {
                // If there are no users in the organization, display a message
                users.length === 0 && invitations.length === 0 ? (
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
                      Active
                    </TableCell>
                    <TableCell>
                      {u.role.charAt(0).toUpperCase() +
                        u.role.slice(1).toLowerCase()}
                    </TableCell>
                    <TableCell className="flex items-center justify-end gap-4">
                      {u.id !== user?.id ? (
                        <DeleteUser
                          email={u.email}
                          organizationId={organizationId}
                        />
                      ) : null}
                    </TableCell>
                  </TableRow>
                );
              })}
              {invitations
                .filter((invitation) => invitation.status === "PENDING")
                .map((u) => {
                  return (
                    <TableRow key={u.id} className="h-12">
                      <TableCell>{u.name}</TableCell>
                      <TableCell>{u.email}</TableCell>
                      <TableCell className="hidden md:table-cell">
                        {/* Check if invite expired */}
                        {new Date(u.expiresAt) < new Date()
                          ? "Invitation expired"
                          : "Invited"}
                      </TableCell>
                      <TableCell>
                        {u.role.charAt(0).toUpperCase() +
                          u.role.slice(1).toLowerCase()}
                      </TableCell>
                      <TableCell className="flex items-center justify-end gap-4">
                        {u.id !== user?.id ? (
                          <DeleteUser
                            email={u.email}
                            organizationId={organizationId}
                          />
                        ) : null}
                      </TableCell>
                    </TableRow>
                  );
                })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
      <CardFooter>
        <CreateUser organizationId={organizationId} />
      </CardFooter>
    </Card>
  );
};
