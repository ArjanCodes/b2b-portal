import { CaretSortIcon } from "@radix-ui/react-icons";
import type { ColumnDef } from "@tanstack/react-table";

import { Button } from "@/components/ui/button";
import { DeleteInvite } from "./delete";
import { ResendInvite } from "./resend";
import type { TableMember } from "./table";

const createColumns = (canManage: boolean): ColumnDef<TableMember>[] => {
  const base: ColumnDef<TableMember>[] = [
    {
      accessorKey: "name",
      header: ({ column }) => {
        return (
          <Button
            variant="ghost"
            className="px-1.5 md:px-4"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            Name
            <CaretSortIcon className="ml-1 size-4 md:ml-2" />
          </Button>
        );
      },
      cell: ({ row }) => {
        const { name, email, status } = row.original;

        return (
          <div className="min-w-0 md:ml-4">
            <div className="capitalize">{name}</div>
            <div className="mt-0.5 break-all text-xs lowercase text-muted-foreground md:hidden">
              {email}
            </div>
            {canManage && status !== "active" ? (
              <div className="flex flex-wrap gap-2 pt-2 md:hidden">
                <ResendInvite email={email} />
                <DeleteInvite email={email} />
              </div>
            ) : null}
          </div>
        );
      },
    },
    {
      accessorKey: "email",
      meta: { className: "hidden md:table-cell" },
      header: ({ column }) => {
        return (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            Email
            <CaretSortIcon className="ml-2 size-4" />
          </Button>
        );
      },
      cell: ({ row }) => (
        <div className="lowercase">{row.getValue("email")}</div>
      ),
    },
    {
      accessorKey: "role",
      header: ({ column }) => {
        return (
          <Button
            variant="ghost"
            className="px-1.5 md:px-4"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            Role
            <CaretSortIcon className="ml-1 size-4 md:ml-2" />
          </Button>
        );
      },
      cell: ({ row }) => (
        <div className="capitalize">
          {(row.getValue("role") as string).toLowerCase()}
        </div>
      ),
    },
    {
      accessorKey: "status",
      header: ({ column }) => {
        return (
          <Button
            variant="ghost"
            className="px-1.5 md:px-4"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            Status
            <CaretSortIcon className="ml-1 size-4 md:ml-2" />
          </Button>
        );
      },
      cell: ({ row }) => {
        const status = row.getValue("status") as string;

        return <div className="capitalize">{status}</div>;
      },
    },
  ];

  if (canManage) {
    base.push({
      id: "actions",
      meta: { className: "hidden md:table-cell" },
      header: () => {
        return <div className="text-right">Actions</div>;
      },
      cell: ({ row }) => {
        const { email, status } = row.original;

        if (status === "active") {
          return null;
        }

        return (
          <div className="flex items-center justify-end space-x-4">
            <ResendInvite email={email} />
            <DeleteInvite email={email} />
          </div>
        );
      },
    });
  }

  return base;
};

export const adminColumns: ColumnDef<TableMember>[] = createColumns(true);

export const memberColumns: ColumnDef<TableMember>[] = createColumns(false);
