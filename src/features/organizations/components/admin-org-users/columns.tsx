import { CaretSortIcon } from "@radix-ui/react-icons";
import type { ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SendInviteToAdmin } from "@/features/organizations/components/admin-send-invite";
import { useCopyToClipboard } from "@/hooks/copy-to-clipboard";
import { DeleteUser } from "./delete";
import { ImpersonateUser } from "./impersonate";
import type { TableUser } from "./table";

function EmailCell({ user }: { user: TableUser }) {
  const { copyToClipboard } = useCopyToClipboard();

  return (
    <button
      type="button"
      className="lowercase hover:cursor-pointer"
      onClick={() => {
        copyToClipboard(user.email);
        toast.success(`Email ${user.email} copied to clipboard`);
      }}
    >
      {user.email}
    </button>
  );
}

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
    cell: ({ row }) => <EmailCell user={row.original} />,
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
