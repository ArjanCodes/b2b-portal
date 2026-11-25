import { CaretSortIcon } from "@radix-ui/react-icons";
import type { Column, ColumnDef } from "@tanstack/react-table";

import { Button } from "@/components/ui/button";
import { DeleteInvite } from "./delete";
import { ResendInvite } from "./resend";
import type { TableMember } from "./table";

const DESKTOP_ONLY = { className: "hidden md:table-cell" };

const SortHeader = ({
  column,
  label,
}: {
  column: Column<TableMember>;
  label: string;
}) => (
  <Button
    variant="ghost"
    onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
  >
    {label}
    <CaretSortIcon className="ml-2 size-4" />
  </Button>
);

const InviteActions = ({ email }: { email: string }) => (
  <>
    <ResendInvite email={email} />
    <DeleteInvite email={email} />
  </>
);

const createColumns = (canManage: boolean): ColumnDef<TableMember>[] => [
  {
    accessorKey: "name",
    header: ({ column }) => <SortHeader column={column} label="Name" />,
    cell: ({ row }) => {
      const { name, email, role, status } = row.original;

      return (
        <div className="min-w-0 md:ml-4">
          <div className="capitalize">{name}</div>
          <div className="mt-0.5 break-all text-muted-foreground text-xs md:hidden">
            {email.toLowerCase()}
          </div>
          <div className="mt-0.5 text-muted-foreground text-xs capitalize md:hidden">
            {role.toLowerCase()} · {status}
          </div>
          {canManage && status !== "active" ? (
            <div className="flex flex-wrap gap-2 pt-2 md:hidden">
              <InviteActions email={email} />
            </div>
          ) : null}
        </div>
      );
    },
  },
  {
    accessorKey: "email",
    meta: DESKTOP_ONLY,
    header: ({ column }) => <SortHeader column={column} label="Email" />,
    cell: ({ row }) => <div className="lowercase">{row.original.email}</div>,
  },
  {
    accessorKey: "role",
    meta: DESKTOP_ONLY,
    header: ({ column }) => <SortHeader column={column} label="Role" />,
    cell: ({ row }) => (
      <div className="capitalize">{row.original.role.toLowerCase()}</div>
    ),
  },
  {
    accessorKey: "status",
    meta: DESKTOP_ONLY,
    header: ({ column }) => <SortHeader column={column} label="Status" />,
    cell: ({ row }) => <div className="capitalize">{row.original.status}</div>,
  },
  ...(canManage
    ? [
        {
          id: "actions",
          meta: DESKTOP_ONLY,
          header: () => <div className="text-right">Actions</div>,
          cell: ({ row }) =>
            row.original.status === "active" ? null : (
              <div className="flex items-center justify-end space-x-4">
                <InviteActions email={row.original.email} />
              </div>
            ),
        } satisfies ColumnDef<TableMember>,
      ]
    : []),
];

export const adminColumns = createColumns(true);

export const memberColumns = createColumns(false);
