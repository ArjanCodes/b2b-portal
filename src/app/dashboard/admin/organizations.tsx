import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { searchOrganizations } from "@/lib/crud/organizations";
import { searchUsers } from "@/lib/crud/users";
import Link from "next/link";
import { DeleteOrganization } from "./delete-organization";

type Props = {};

export const Organizations = async (props: Props) => {
  const organizations = await searchOrganizations({});

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Admin</TableHead>
          <TableHead className="hidden md:block">Users</TableHead>
          <TableHead></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {organizations.map(async (org) => {
          const users = await searchUsers(
            { organizationId: org.id, role: "ADMIN" },
            {
              orderBy: { createdAt: "asc" },
            },
          );

          const sysAdminUsers = users.filter((user) => user.isSysAdmin);

          return (
            <TableRow key={org.id} className="h-12">
              <TableCell>
                <Link href={`/dashboard/admin/organization/${org.id}`}>
                  <div className="font-medium">{org.name}</div>
                </Link>
              </TableCell>
              <TableCell>
                <Link href={`/dashboard/admin/organization/${org.id}`}>
                  {users.length ? users[0].email : "N/A"}
                </Link>
              </TableCell>
              <TableCell className="hidden md:table-cell">
                <Link href={`/dashboard/admin/organization/${org.id}`}>
                  {users.length}
                </Link>
              </TableCell>
              <TableCell className="text-right">
                {!sysAdminUsers.length && (
                  <DeleteOrganization organizationId={org.id} />
                )}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
};
