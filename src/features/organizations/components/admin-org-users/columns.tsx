import { Button } from "@/components/ui/button";
import { useCopyToClipboard } from "@/hooks/copy-to-clipboard";
import { CaretSortIcon } from "@radix-ui/react-icons";
import { ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";
import { SendInviteToAdmin } from "@/features/organizations/components/admin-send-invite";
import { DeleteUser } from "./delete";
import { ImpersonateUser } from "./impersonate";
import { TableUser } from "./table";

export const columns: ColumnDef<TableUser>[] = [
  {
    accessorKey: "name",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Name
          <CaretSortIcon className="ml-2 size-4" />
        </Button>
      );
    },
    cell: ({ row }) => (
      <div className="ml-4 capitalize">{row.getValue("name")}</div>
    ),
  },
  {
    accessorKey: "email",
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
    cell: ({ row }) => {
      const { copyToClipboard } = useCopyToClipboard();

      return (
        <div
          className="lowercase hover:cursor-pointer"
          onClick={() => {
            copyToClipboard(row.getValue("email"));
            toast.success(`Email ${row.original.email} copied to clipboard`);
          }}
        >
          {row.getValue("email")}
        </div>
      );
    },
  },
  {
    accessorKey: "role",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Role
          <CaretSortIcon className="ml-2 size-4" />
        </Button>
      );
    },
    cell: ({ row }) => {
      return <div className="capitalize">{row.getValue("role")}</div>;
    },
  },
  {
    accessorKey: "status",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Status
          <CaretSortIcon className="ml-2 size-4" />
        </Button>
      );
    },
    cell: ({ row }) => {
      return <div>{row.getValue("status")}</div>;
    },
  },
  {
    accessorKey: "actions",
    header: () => <div className="text-right">Actions</div>,
    cell: ({ row }) => {
      const original = row.original as TableUser;

      if (original.isSysAdmin) {
        return <div />;
      }

      return (
        <div className="flex justify-end gap-2">
          <ImpersonateUser user={original} />
          <DeleteUser
            organizationId={original.organizationId}
            email={original.email}
          />
          {original.role === "admin" ? (
            <SendInviteToAdmin
              organizationId={original.organizationId}
              adminEmail={original.email}
            />
          ) : null}
        </div>
      );
    },
  },
];
