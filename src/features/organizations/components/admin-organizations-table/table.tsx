import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { searchOrganizations } from "@/features/organizations/db";
import { searchSeats } from "@/features/seats/db";
import { searchUsers } from "@/features/auth/db";
import Link from "next/link";
import { DeleteOrganization } from "./delete";
import { SendInviteToAdmin } from "@/features/organizations/components/admin-send-invite";

export const OrganizationsTable = async () => {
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
                  className="block size-full"
                  aria-label={`View ${org.name} details`}
                >
                  <div className="font-medium">{org.name}</div>
                </Link>
              </TableCell>
              <TableCell className="hidden md:table-cell">
                <Link
                  href={`/admin/organizations/${org.id}`}
                  className="block size-full"
                  aria-hidden="true"
                  tabIndex={-1}
                >
                  {users.length ? users[0].email : "N/A"}
                </Link>
              </TableCell>
              <TableCell>
                <Link
                  href={`/admin/organizations/${org.id}`}
                  className="block size-full"
                  aria-hidden="true"
                  tabIndex={-1}
                >
                  {users.length}
                </Link>
              </TableCell>
              <TableCell>
                <Link
                  href={`/admin/organizations/${org.id}`}
                  className="block size-full"
                  aria-hidden="true"
                  tabIndex={-1}
                >
                  {seats.length}
                </Link>
              </TableCell>

              <TableCell className="flex w-fit items-center gap-2 text-right">
                {!sysAdminUsers.length && users.length && (
                  <SendInviteToAdmin
                    organizationId={org.id}
                    adminEmail={users[0].email}
                  />
                )}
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
