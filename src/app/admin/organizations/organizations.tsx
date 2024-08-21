import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { searchOrganizations } from "@/lib/crud/organizations";
import { searchSeats } from "@/lib/crud/seats";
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
          <TableHead className="hidden md:block">Admin</TableHead>
          <TableHead>Users</TableHead>
          <TableHead>Seats</TableHead>
          <TableHead className="w-[70px]"></TableHead>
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

          const seats = await searchSeats({ organizationId: org.id });

          return (
            <TableRow key={org.id} className="h-12">
              <TableCell>
                <Link
                  href={`/admin/organizations/${org.id}`}
                  className="block h-full w-full"
                  aria-label={`View ${org.name} details`}
                >
                  <div className="font-medium">{org.name}</div>
                </Link>
              </TableCell>
              <TableCell className="hidden md:table-cell">
                <Link
                  href={`/admin/organizations/${org.id}`}
                  className="block h-full w-full"
                  aria-hidden="true"
                  tabIndex={-1}
                >
                  {users.length ? users[0].email : "N/A"}
                </Link>
              </TableCell>
              <TableCell>
                <Link
                  href={`/admin/organizations/${org.id}`}
                  className="block h-full w-full"
                  aria-hidden="true"
                  tabIndex={-1}
                >
                  {users.length}
                </Link>
              </TableCell>
              <TableCell>
                <Link
                  href={`/admin/organizations/${org.id}`}
                  className="block h-full w-full"
                  aria-hidden="true"
                  tabIndex={-1}
                >
                  {seats.length}
                </Link>
              </TableCell>
              <TableCell className="w-fit text-right">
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
