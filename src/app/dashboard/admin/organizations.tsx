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
          <TableHead className="w-[50px]" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {organizations.map(async (org) => {
          // Get first user of the organization
          const users = await searchUsers(
            { organizationId: org.id, role: "ADMIN" },
            {
              orderBy: { createdAt: "asc" },
              take: 1,
            },
          );

          return (
            <TableRow key={org.id}>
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
                <Link href={`/dashboard/admin/organization/${org.id}`}></Link>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
};
